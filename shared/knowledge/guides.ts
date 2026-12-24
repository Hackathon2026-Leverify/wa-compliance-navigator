/** The long version of a registration: every step with what to do and why, and the official words explained. Taken from the pages named in `src` of each registration. */
export interface GuideStep { do: string; how: string; list?: [string, string][] }
export interface Guide { words?: [string, string][]; steps: GuideStep[] }
const SAW_IN: GuideStep = { do: 'Sign in with your state login (SAW)', how: 'It is the user ID you made on SecureAccess Washington. Enter the code they send you. No login yet? Make that first.' };
const UBI: [string, string] = ['UBI number', 'Your 9-digit business ID in Washington. Every state agency uses it.'];
const AGENT: GuideStep = { do: 'Add your registered agent', how: 'This is who receives legal letters for the company. It can be you. It needs a street address in Washington, not a PO box, and an email. Tick the box that says the agent agrees.' };
const company = (corp: boolean): Guide => ({
  words: [corp ? ['Articles of Incorporation', 'The paper that creates a corporation. It gives the company name, its agent, its shares and who is setting it up.'] : ['Certificate of Formation', 'The paper that creates an LLC. It gives the company name, its agent, its address and who is setting it up.'], ['Registered agent', 'The person or service that receives legal letters for the company.'], ['Governor', corp ? 'A person who runs the company, such as a director.' : 'A person who runs the LLC, such as a member or manager.'], ...(corp ? [['Shares', 'Pieces of ownership. The people who hold them own the company.'] as [string, string]] : []), UBI],
  steps: [
    { do: 'Open the state filing system and sign in', how: 'First time? Make a user account there. This is the Secretary of State’s own site.' },
    { do: 'Start a new company', how: `Choose “Create or Register a Business”, then “I would like to form a Washington State business”. Pick “${corp ? 'WA Profit Corporation' : 'WA Limited Liability Company'}” and choose Continue.` },
    { do: 'Answer the UBI question', how: 'New business? Choose No, and the state gives you a number. Do not use a number from a sole proprietorship or partnership.' },
    { do: 'Enter the company name', how: `Type the name and choose “Look Up” to see if it is free. It must include ${corp ? 'a word such as “Corporation”, “Inc.” or “Ltd”' : '“LLC” or “Limited Liability Company”'}. Words such as “bank” and “trust” are not allowed. The state makes the final check.` },
    AGENT,
    { do: `Fill in the ${corp ? 'Articles of Incorporation' : 'Certificate of Formation'}`, how: 'The online form makes this paper from your answers. You only upload your own if you already have one written.', list: [...(corp ? [['Shares', 'How many shares the company may issue, and the class. You need at least one.'] as [string, string]] : []), ['Principal office', 'Your main street address and email. It can be outside Washington. No PO box.'], ['Duration', 'How long the company lasts. Leave it as “Perpetual” if it has no end date.'], ['Effective date', 'The day it starts: the filing date, or a day up to 90 days later.'], corp ? ['Incorporator', 'The person setting up the corporation. Add a name and address.'] : ['Executor', 'The person setting up the LLC. Add a name and address.']] },
    { do: 'Add who runs it and what it does', how: 'Add each governor’s name and pick your type of business from the list. This is your first report to the state. It is free if you do it now. If you choose “Defer”, it is due within 120 days and costs $10.' },
    { do: 'Sign and check everything', how: 'Type your name, tick the box to confirm it is true, and choose Continue. Read the review page. Use Back to fix a mistake.' },
    { do: 'Pay', how: 'Choose “Add to Cart”, “Checkout”, “Proceed to Checkout”, then “Place your Order”. It is $200. You can add $100 for faster service.' },
    { do: 'Save your papers', how: 'When it is approved, look in “Notices and Filed Documents” in your account. Save the paper and your UBI number. Next, get your EIN and your business license.' },
  ],
});
export const GUIDES: Record<string, Guide> = {
  'sos-llc': company(false), 'sos-corp': company(true),
  saw: { words: [['SAW', 'SecureAccess Washington. One login for many state agencies.']], steps: [
    { do: 'Open the website and choose “Sign Up”', how: 'Already have a SAW login from another agency? Use that one. You need only one.' },
    { do: 'Enter your name and email', how: 'Use an email you can open now. They send a message to it.' },
    { do: 'Add a second email and a phone number', how: 'You can skip this, but it helps. The state sends a code when you sign in, and this gives you more ways to get it.' },
    { do: 'Pick a user ID and password', how: 'The user ID must be 4 to 32 characters. Keep both somewhere safe.' },
    { do: 'Open the email and click the link', how: 'The account does not work until you do this. Nothing there? Look in your spam folder.' },
    { do: 'Sign in and enter the code', how: 'Choose where to get the code, type it in and choose Submit.' },
    { do: 'Add agencies when you need them', how: 'Your list starts empty. Later, choose “Add a New Service” to connect Employment Security, Paid Leave and others.' } ] },
  ein: { words: [['EIN', 'Employer Identification Number. A 9-digit tax number for your business, like an ID card.'], ['ITIN', 'A tax number for people who cannot get a Social Security number.'], ['Responsible party', 'The person who owns or controls the business.']], steps: [
    { do: 'Register your company first', how: 'Have an LLC or corporation? Wait for the state to approve it. Sole proprietors can skip this.' },
    { do: 'Get your details ready', how: 'The application closes after 15 minutes without typing, and you cannot save it. Have the owner’s number, the exact business name and the address beside you.' },
    { do: 'Open the website and start', how: 'The button above goes to the IRS form. It is free. Leave any website that asks you to pay.' },
    { do: 'Choose your business type', how: 'Pick the same type you registered: LLC, corporation, partnership or sole proprietor. For an LLC, say how many owners it has.' },
    { do: 'Say why you need an EIN', how: 'Most people choose that they started a new business. Hiring staff and opening a bank account are other reasons.' },
    { do: 'Enter the responsible party', how: 'Type the name and Social Security number or ITIN on the IRS site only. Have neither? You cannot use the online form. Apply by phone, fax or mail with Form SS-4.' },
    { do: 'Enter the business name, address and start date', how: 'Copy the name exactly as it is on your state paper. Say if you will have employees.' },
    { do: 'Get your number and save the letter', how: 'Choose to get the letter online. Save it and print it. Your bank and the state will ask for it.' } ] },
  eftps: { words: [['EFTPS', 'The free government website for paying federal tax.'], ['PIN', 'A secret number the government mails to you.']], steps: [
    { do: 'Check your mail first', how: 'When you get an EIN and say you will have staff, the IRS often signs you up. A PIN then comes by post. If you have it, go to step 5.' },
    { do: 'No PIN? Open the website and enroll', how: 'Choose to enroll as a business.' },
    { do: 'Enter your EIN and business details', how: 'The name and address must match what the IRS has.' },
    { do: 'Enter your bank account', how: 'This is the account your tax is paid from. Type it only on the EFTPS site.' },
    { do: 'Wait for the PIN', how: 'It comes by mail in about 5 to 7 business days. Do this well before your first payday.' },
    { do: 'Sign in and make a password', how: 'Use Login.gov or ID.me. Then enter your EIN and PIN, and make your password.' },
    { do: 'Schedule a payment', how: 'Choose the tax, the period and the day. Schedule it by 8 p.m. Eastern time the day before it is due. Save the confirmation number.' } ] },
  license: { words: [UBI, ['Endorsement', 'An extra license added to your main one, for a city or a special trade.'], ['Trade name', 'Another name you use for the business. Also called “doing business as”.']], steps: [
    { do: 'Register your company first', how: 'LLCs and corporations need the Secretary of State’s approval before this. Sole proprietors and general partnerships can start here.' },
    { do: 'Answer the questions on the website', how: 'Say what you do and where. It then lists the licenses and the city or state extras you need.' },
    { do: 'Choose to apply online', how: 'Sign in to My DOR with your state login (SAW). By mail it can take up to six weeks.' },
    { do: 'Enter your business details', how: 'Give your UBI number if you have one, the owners, the address and the date you start.' },
    { do: 'Say what you do and what you expect to earn', how: 'The state uses this to set up your tax account and to decide how often you file.' },
    { do: 'Add cities, staff and other names', how: 'Tick each city you work in. Hiring? Choose “Hire Employees”. This also opens your L&I and unemployment accounts. Another business name costs $5.' },
    { do: 'Check it and pay', how: 'The basic fee is $50. City and state extras are added to it. Save the receipt.' },
    { do: 'Wait for your license', how: 'It takes about 10 business days, or 2 to 3 weeks more with city or state extras. Print it and keep it at your business.' } ] },
  mydor: { words: [['My DOR', 'The Department of Revenue’s website, where you file your state tax return.'], ['Letter ID', 'A code printed on letters from the Department of Revenue.']], steps: [
    { do: 'Wait for the letter', how: 'After you get your license, the state mails a letter called “New Tax Registration”.' },
    { do: 'Find two numbers on it', how: 'You need the Letter ID and your account ID.' },
    { do: 'Open My DOR and sign in', how: 'Use your state login (SAW) and enter the code they send you.' },
    { do: 'Choose “Access your account using a letter ID”', how: 'This links the business to your login.' },
    { do: 'Type both numbers', how: 'Copy them exactly as they are on the letter.' },
    { do: 'Letter lost?', how: 'Ask for a new one on the same site. If it says an administrator already exists, someone else has access. Ask that person to add you.' },
    { do: 'Check how often you file', how: 'Your account shows if you file monthly, quarterly or yearly. Put the same schedule in this app under Business details.' } ] },
  reseller: { words: [['Reseller permit', 'A paper that lets you buy goods for resale without paying sales tax. You still collect sales tax from your customers.']], steps: [
    { do: 'Check that you need it', how: 'It is for goods you buy to sell again. It is not for things your business uses, such as tools or a computer.' },
    { do: 'Be up to date', how: 'You need an active business license and your tax returns filed.' },
    { do: 'Sign in to My DOR', how: 'Use your state login (SAW). Your business must already be linked.' },
    { do: 'Open your business and find the reseller permit', how: 'Choose to apply for a new permit.' },
    { do: 'Answer the questions', how: 'Say what you buy and what you sell.' },
    { do: 'Send it and wait for the answer', how: 'The state can say yes, ask for more, or say no.' },
    { do: 'Give a copy to each supplier', how: 'They need it before they stop charging you sales tax. Write down the date it ends, so you can renew.' } ] },
  lni: { words: [['Workers’ compensation', 'Insurance that pays when a worker is hurt on the job. In Washington you buy it from the state.'], ['Risk class', 'The group your work belongs to. It sets your price.']], steps: [
    { do: 'Know your first hire date', how: 'Apply no more than 90 days before you hire, and before anyone starts work.' },
    { do: 'Open the Business License Application', how: 'Sign in to My DOR with your state login. L&I uses the same form as your business license.' },
    { do: 'Choose “Hire Employees”', how: 'New business? Do it while you apply for your license. Already licensed? Update your license to say you are hiring. That costs $10.' },
    { do: 'Describe the work', how: 'Say what each kind of worker does, how many you will have and when they start. Be exact, because it sets your price.' },
    { do: 'Send it and pay', how: 'L&I gets your application within a week.' },
    { do: 'Talk to your account manager', how: 'Someone from L&I contacts you to confirm the type of work. Ask what your rate will be.' },
    { do: 'Read what L&I mails you', how: 'You get your account ID, a rate notice, a certificate of coverage and posters.' },
    { do: 'Put up the posters and plan your reports', how: 'Hang them where staff can see them. Report the hours worked every quarter.' } ] },
  mylni: { words: [['PAC code', 'A secret code from L&I that proves the account is yours.'], ['L&I account ID', 'The number of your workers’ compensation account.']], steps: [
    { do: 'Find your L&I letter', how: 'You need your L&I account ID and the PAC code. No code? Call L&I at 360-902-4817.' },
    { do: 'Open My L&I and choose “Sign up”', how: 'Already have a state login (SAW)? Try to sign in with it first.' },
    { do: 'Enter your name and email', how: 'Pick a user ID and password, then open the email they send you.' },
    { do: 'Sign in again', how: 'Use your new user ID and password.' },
    { do: 'Choose “Employer”', how: 'This opens the tools for a business with staff.' },
    { do: 'Type your business details', how: 'Enter the business name, UBI number, account ID and PAC code.' },
    { do: 'Look around', how: 'Here you see your rate, file each quarterly report and pay.' } ] },
  contractor: { words: [['Bond', 'A promise from a bond company to pay a customer if you do not do the job right.'], ['Liability insurance', 'Pays if your work hurts someone or damages something.'], ['Notarized', 'Signed in front of a notary, who checks your ID.']], steps: [
    { do: 'Get your business license first', how: 'Use the same business name everywhere. Even a small difference can stop your application.' },
    { do: 'Choose general or specialty', how: 'General: you do more than one trade or hire other contractors. Specialty: you do one trade.' },
    { do: 'Buy the bond', how: 'It is $30,000 for a general contractor and $15,000 for a specialty. You pay the bond company a part of that each year.' },
    { do: 'Buy liability insurance', how: 'Ask the insurer for a certificate that names L&I and shows your exact business name.' },
    { do: 'Fill in the application', how: 'Get it from the L&I page. Add the owners, your UBI number and your trade.' },
    { do: 'Sign it in front of a notary', how: 'Do not sign before you get there.' },
    { do: 'Send it all with the fee', how: 'The fee is $150.20. Take it to an L&I office or mail it, with the bond and the insurance certificate. Mail takes 4 to 6 weeks.' },
    { do: 'Wait for your number before you work', how: 'Do not advertise or start jobs before L&I registers you. Then put your number on ads and contracts.' } ] },
  minor: { words: [['Minor', 'Anyone under 18.']], steps: [
    { do: 'Check the job is allowed', how: 'Some work is not allowed for people under 18. L&I lists it on its website.' },
    { do: 'Open the Business License Application', how: 'Sign in to My DOR with your state login.' },
    { do: 'Choose “Hire Employees under 18”', how: 'This adds the minor work permit to your license. You need it at each workplace.' },
    { do: 'Get proof of age', how: 'Keep a copy for each young worker.' },
    { do: 'Get the Parent/School Authorization form signed', how: 'Do it for each one before they start. It shows the hours and the work.' },
    { do: 'Put the permit on the wall', how: 'It must be at the place where they work.' },
    { do: 'Keep to the hours and renew on time', how: 'Work hours are limited, and more limited in school weeks. Renew the permit with your license.' } ] },
  esd: { words: [['Unemployment insurance', 'A tax the employer pays. It gives money to workers who lose their job. You do not take it from wages.'], ['ESD number', 'Your account number with the Employment Security Department.']], steps: [
    { do: 'Check if you already did it', how: 'If you chose “Hire Employees” for L&I, this is done too. One form opens both accounts. Go to step 5.' },
    { do: 'Open the Business License Application', how: 'Sign in to My DOR with your state login.' },
    { do: 'Choose “Hire Employees”', how: 'Do it no more than 90 days before you hire.' },
    { do: 'Enter your staff details', how: 'Say how many people you will hire and the first day you will pay wages.' },
    { do: 'Wait for the letter', how: 'Employment Security sends your account details.' },
    { do: 'Save your ESD number and tax rate', how: 'You need the number to file. The rate can change every year.' },
    { do: 'Set up online filing', how: 'The next registration, EAMS, is where you send your wage report every quarter.' } ] },
  eams: { words: [['EAMS', 'The Employment Security website where you report wages and pay unemployment tax.']], steps: [
    { do: 'Have your ESD number ready', how: 'It is on the letter from Employment Security.' }, SAW_IN,
    { do: 'Choose “Add a New Service”', how: 'Then choose to browse a list of services by agency.' },
    { do: 'Pick “Employment Security Department”', how: 'Scroll down the list to find it.' },
    { do: 'Choose “Apply” next to EAMS', how: 'Its full name is Employer Account Management Services. Then choose “Access Now”.' },
    { do: 'Add your business', how: 'Choose “+Add” and type your ESD number.' },
    { do: 'File each quarter here', how: 'Send each worker’s wages and hours, then pay. File even when you paid no wages.' } ] },
  pfml: { words: [['Paid Leave', 'Pays workers who need time off for a baby, an illness or family care.'], ['WA Cares', 'State insurance for long-term care. Workers pay it from wages.'], UBI], steps: [
    { do: 'Have your UBI number ready', how: 'It is the 9-digit number on your business license.' }, SAW_IN,
    { do: 'Add the service', how: 'Choose to add a service, then pick “Paid Family and Medical Leave (PFML)”. It is listed under Employment Security.' },
    { do: 'Open it and register your business', how: 'Choose to set up an employer account and enter your UBI number.' },
    { do: 'Check your mailing address', how: 'A letter goes there. Fix the address first if it is wrong.' },
    { do: 'Choose “Request PIN”', how: 'The PIN proves the business is yours. It comes by mail in 7 to 10 business days.' },
    { do: 'Enter the PIN', how: 'Sign in again and type it exactly as in the letter. You can file reports while you wait.' },
    { do: 'Report every quarter', how: 'One report covers both Paid Leave and WA Cares.' } ] },
  dshs: { words: [['New hire report', 'A short notice to the state each time you hire. It helps collect child support.'], ['DCS Online', 'The website of the Division of Child Support, where you report.']], steps: [
    { do: 'Collect the new worker’s details', how: 'You need the name, address, Social Security number, date of birth and date of hire. Most are on the W-4 form. Type them only on the state site.' }, SAW_IN,
    { do: 'Choose “Add a New Service”', how: 'Pick “DCS Online”.' },
    { do: 'Add your company', how: 'Enter the business name, address and EIN.' },
    { do: 'Report the new worker', how: 'Do it within 20 days of the first day, whatever the age or hours.' },
    { do: 'Report people you hire back', how: 'Report again if they were away for 60 days or more.' },
    { do: 'Cannot go online?', how: 'Fax 800-782-0624 or call 800-562-0479.' },
    { do: 'Keep proof', how: 'Save the confirmation or write down the date you reported.' } ] },
};
/** The key of the guide for a step: a company's own paper depends on its type. */
export const guideKey = (id: string, corp: boolean) => (id === 'sos' || id === 'file' ? (corp ? 'sos-corp' : 'sos-llc') : GUIDES[id] ? id : undefined);
export const guideText = (g: Guide) => g.steps.map((s) => `${s.do}. ${s.how}${s.list ? ` ${s.list.map(([a, b]) => `${a}: ${b}`).join(' ')}` : ''}`);
