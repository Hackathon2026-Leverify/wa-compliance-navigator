import { Building2, FileText, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import type { StartType } from '@shared/knowledge/start';
/** The company types, as they read in a sentence. */
export const TYPES: [StartType, string][] = [['llc', 'an LLC'], ['corp', 'a corporation'], ['sole', 'a sole proprietor'], ['gp', 'a partnership']];
/** One picture for each heading of the registration process. */
export const STAGE: LucideIcon[] = [Building2, FileText, ShieldCheck, Users];
