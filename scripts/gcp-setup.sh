#!/usr/bin/env bash
# One-time Google Cloud setup. Run it yourself, for example in Cloud Shell. It is safe to run again.
#   PROJECT_ID=my-project REGION=us-west1 GITHUB_REPO=Hackathon2026-Leverify/wa-compliance-navigator bash scripts/gcp-setup.sh
set -euo pipefail
: "${PROJECT_ID:?Set PROJECT_ID}" "${REGION:?Set REGION, for example us-west1}" "${GITHUB_REPO:?Set GITHUB_REPO as owner/name}"
SERVICE="${SERVICE:-wa-compliance-navigator}"; DATABASE="${FIRESTORE_DATABASE:-(default)}"; DB_LOCATION="${FIRESTORE_LOCATION:-$REGION}"
# Account names allow 30 characters, and "-deploy" is added below.
[ ${#SERVICE} -le 23 ] || { echo "SERVICE can be at most 23 characters."; exit 1; }
cat <<PLAN
This will set up, in project $PROJECT_ID ($REGION):
  - APIs: Cloud Run, Firestore, Artifact Registry, Secret Manager, IAM
  - Firestore database $DATABASE in $DB_LOCATION. The location can never be changed.
  - An image store, two service accounts and one or two secrets
  - Keyless sign-in for GitHub, only for the main branch of $GITHUB_REPO
  - Cloud Run service $SERVICE with a placeholder page. Its address is public; the app itself asks for a team sign-in.
Small use often fits in the free allowances, but the project needs billing and charges are possible.
PLAN
read -r -p "Continue? Type yes: " ok; [ "$ok" = yes ] || { echo "Nothing was changed."; exit 0; }

g() { gcloud --project "$PROJECT_ID" --quiet "$@"; }
retry() { for i in 1 2 3 4 5 6; do "$@" >/dev/null && return 0; echo "Waiting for Google Cloud to catch up ($i)…"; sleep 10; done; echo "This step kept failing: $*" >&2; return 1; }
RUN_SA="$SERVICE-run@$PROJECT_ID.iam.gserviceaccount.com"; CI_SA="$SERVICE-deploy@$PROJECT_ID.iam.gserviceaccount.com"

echo "1. APIs"; g services enable run.googleapis.com firestore.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com cloudresourcemanager.googleapis.com
NUMBER=$(g projects describe "$PROJECT_ID" --format='value(projectNumber)')

echo "2. Database"
g firestore databases describe --database="$DATABASE" >/dev/null 2>&1 || g firestore databases create --database="$DATABASE" --location="$DB_LOCATION" --type=firestore-native --delete-protection
KIND=$(g firestore databases describe --database="$DATABASE" --format='value(type)'); [ "$KIND" = FIRESTORE_NATIVE ] || { echo "Database $DATABASE is $KIND. Run again with FIRESTORE_DATABASE=wacn, and set the same GitHub variable."; exit 1; }
for f in profile tasks "done" custom chat; do g firestore indexes fields update "$f" --database="$DATABASE" --collection-group=businesses --disable-indexes --async >/dev/null; done # never searched, so not indexed

echo "3. Image store"; g artifacts repositories describe "$SERVICE" --location="$REGION" >/dev/null 2>&1 || g artifacts repositories create "$SERVICE" --location="$REGION" --repository-format=docker

echo "4. Service accounts"
g iam service-accounts describe "$RUN_SA" >/dev/null 2>&1 || g iam service-accounts create "$SERVICE-run" --display-name="$SERVICE app"
g iam service-accounts describe "$CI_SA" >/dev/null 2>&1 || g iam service-accounts create "$SERVICE-deploy" --display-name="$SERVICE GitHub deploys"
retry g projects add-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:$RUN_SA" --role=roles/datastore.user --condition=None
retry g projects add-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:$CI_SA" --role=roles/run.developer --condition=None
retry g artifacts repositories add-iam-policy-binding "$SERVICE" --location="$REGION" --member="serviceAccount:$CI_SA" --role=roles/artifactregistry.writer
retry g iam service-accounts add-iam-policy-binding "$RUN_SA" --member="serviceAccount:$CI_SA" --role=roles/iam.serviceAccountUser

echo "5. Secrets"
S1="$SERVICE-session-secret"; S2="$SERVICE-anthropic-api-key"
has() { [ -n "$(g secrets versions list "$1" --filter=state=ENABLED --limit=1 --format='value(name)' 2>/dev/null || true)" ]; }
put() { g secrets describe "$1" >/dev/null 2>&1 || g secrets create "$1" --replication-policy=automatic; g secrets versions add "$1" --data-file=- >/dev/null; retry g secrets add-iam-policy-binding "$1" --member="serviceAccount:$RUN_SA" --role=roles/secretmanager.secretAccessor; }
has "$S1" || openssl rand -base64 48 | tr -d '\n' | put "$S1"
ASSISTANT=false
if has "$S2"; then ASSISTANT=true; else read -r -s -p "Anthropic API key for Ask Claude (hidden; press Enter to skip): " KEY; echo; if [ -n "$KEY" ]; then printf %s "$KEY" | put "$S2"; ASSISTANT=true; fi; unset KEY; fi

echo "6. GitHub sign-in without stored keys"
POOL=github; PROVIDER="$SERVICE"
g iam workload-identity-pools describe "$POOL" --location=global >/dev/null 2>&1 || g iam workload-identity-pools create "$POOL" --location=global --display-name=GitHub
g iam workload-identity-pools providers describe "$PROVIDER" --workload-identity-pool="$POOL" --location=global >/dev/null 2>&1 || g iam workload-identity-pools providers create-oidc "$PROVIDER" --workload-identity-pool="$POOL" --location=global --issuer-uri=https://token.actions.githubusercontent.com --attribute-mapping='google.subject=assertion.sub,attribute.repository=assertion.repository' --attribute-condition="assertion.repository == '$GITHUB_REPO' && assertion.ref == 'refs/heads/main'"
retry g iam service-accounts add-iam-policy-binding "$CI_SA" --role=roles/iam.workloadIdentityUser --member="principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/$POOL/attribute.repository/$GITHUB_REPO"

echo "7. Cloud Run address"
g run services describe "$SERVICE" --region="$REGION" >/dev/null 2>&1 || g run deploy "$SERVICE" --region="$REGION" --image=us-docker.pkg.dev/cloudrun/container/hello --service-account="$RUN_SA" --max-instances=3 --allow-unauthenticated
URL=$(g run services describe "$SERVICE" --region="$REGION" --format='value(status.url)')

cat <<DONE

Done. App address: $URL

Google sign-in: add both as "Authorized JavaScript origins" on the OAuth web client
  $URL
  https://$SERVICE-$NUMBER.$REGION.run.app

GitHub > Settings > Secrets and variables > Actions
Secrets
  GCP_WORKLOAD_IDENTITY_PROVIDER = projects/$NUMBER/locations/global/workloadIdentityPools/$POOL/providers/$PROVIDER
  GCP_DEPLOY_SERVICE_ACCOUNT     = $CI_SA
Variables
  GCP_PROJECT_ID    = $PROJECT_ID
  GCP_REGION        = $REGION
  CLOUD_RUN_SERVICE = $SERVICE
  FIRESTORE_DATABASE = $DATABASE
  ENABLE_ASSISTANT  = $ASSISTANT
  GOOGLE_CLIENT_ID  = (from the OAuth web client)
  ALLOWED_DOMAINS   = (your Google Workspace domain)
  ALLOWED_EMAILS    = (optional extra people)
DONE
