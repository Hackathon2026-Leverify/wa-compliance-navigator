/** Privacy and Terms, in plain words. They say only what the app really does, so change them when it changes. */
const PAGES: Record<'privacy' | 'terms', { title: string; lead: string; parts: [string, string[]][] }> = {
  privacy: { title: 'Privacy', lead: 'What Tax Compass keeps, why, and who can see it.', parts: [
    ['What we keep', ['Your name and email, and what you need to sign in.', 'The businesses you add: their names, your answers, what you marked as done, your dates and notes.', 'One random number for each browser and the days it came, to count visitors. Browsers that ask not to be tracked are not counted.']],
    ['Why we keep it', ['To show your plan and your deadlines, to save your progress, and to send you the emails you ask for.']],
    ['Who can see it', ['Other people who use this app cannot see your businesses in it. The people who run this site can reach the storage.', 'This site and its sign-in are hosted by Netlify, so your data is stored there.']],
    ['When you ask Penny', ['Your words, your types of business, the steps you have done and your next dates go to Groq, the AI service that writes her answers.', 'Your business names and amounts are not sent, unless you type an amount or a different name.', 'Some searches open Google or an official website in a new tab. Those sites have their own privacy rules.']],
    ['What not to type', ['Never enter Social Security numbers, bank details or passwords in your answers, your notes or a question.']],
    ['Your choices', ['You can delete a business at any time, and download an existing one in its Settings. Deleting it also deletes its deadlines, notes and chat.']],
  ] },
  terms: { title: 'Terms', lead: 'Please read this before you use Tax Compass.', parts: [
    ['What this is', ['Tax Compass is a guide. It gives general information about the IRS and Washington State, not legal or tax advice.', 'It is not a government site, and it is not affiliated with any government agency.']],
    ['Check before you act', ['Rules, fees and dates change. Rules were matched to official pages but have not been reviewed by a professional. Check the official website before you register, pay or file.', 'City and county rules are not listed.', 'Penny is an AI helper and can make mistakes. For a decision about your own case, ask a tax professional or the agency.']],
    ['What stays with you', ['You register, pay and file on the official websites yourself. Tax Compass does not file or pay anything for you.', 'You are responsible for your answers, your deadlines and your returns. Reminders can fail, so do not depend on them alone.']],
    ['Your account', ['Keep your password to yourself. Use your own account, and add only businesses you may act for.', 'Do not try to break the site or to reach data that is not yours.']],
  ] },
};
export function Legal({ page }: { page: 'privacy' | 'terms' }) {
  const x = PAGES[page];
  return <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8"><h1>{x.title}</h1><p className="mt-2 text-lg text-muted">{x.lead}</p>{x.parts.map(([h, ps]) => <section key={h} className="mt-8"><h2 className="!text-[1.3rem]">{h}</h2><ul className="mt-2 list-disc space-y-1.5 pl-5">{ps.map((p) => <li key={p}>{p}</li>)}</ul></section>)}</article>;
}
