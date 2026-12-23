/**
 * Business activities and their usual tax types, as listed by the Department of Revenue (source: dor_activities).
 * S service and other activities, R retailing with retail sales tax, r retailing B&O only, W wholesaling, M manufacturing,
 * P public utility tax, L litter tax. Longer text is a special classification, named as DOR names it.
 */
const LIST = `Accounting, Bookkeeping, Tax Preparation|S
Actuarial|S
Advertising Agencies|R,S
Amusement & Recreation Services|R,S
Appraisers|S
Architects|S,R
Athletic Clubs|R,S
Attorneys|S
Auto Repair|R
Beauty Salons/Barbers|S,R,L
Boat Washing & Detailing|R
Business Consulting|S
Car Washes and Detailing Services|R,L
Catering|R,W
Child Care|Child care B&O
Collection Contract (without escrow)|S
Commission Salespersons/Agents/Representatives|S
Computer Services|R,W
Construction|W,R,Public road construction B&O,Government contracting B&O
Consumer Goods|R,W,L
Court Reporters|S
Credit Bureau Services|R
Data Processing|R
Dating, Escort Services|R
Dental Labs|M,W
Dentists/Orthodontists|S,R
Design Services|S,R
Direct Sellers|S,R,L
Disc Jockeys|S
Dry Cleaners|R
Engineers|S,R
Entertainers|S
Escrow Services|R
Farming for Hire|S
Games of Chance|S
Graphic Design|S,R
Grocery & Convenience Stores|R,L
Handyman Services|W,R
Horse Boarding|S
Hotels, Motels|R,S,Convention and trade tax,Special hotel/motel tax
Insurance Adjuster, Agent, Broker, Solicitor|Insurance agent commissions B&O
Internet Service Providers|S
Interpreters|S
Janitorial|S
Landscape/Lawn Maintenance/Gardeners|R
Laundry Services|R
Legal, Arbitration, & Mediation|S
Logging|W,M,Extracting B&O
Mailing Bureaus|M,R,W
New Construction Cleanup|W,R
Newspaper Delivery/Sales|P,r
Optometrists|S,R
Painting|R,W,Government contracting B&O
Personal Trainers|R
Photographers|R,W,S,Royalties B&O
Physicians|S
Pressure Washing|R,W
Private Investigators|R
Protective Services|R
Remodeling|W,R
Rental of Equipment with Operator|R
Repair of Tangible Personal Property|W,R
Restaurants|R,L
Ride Share/Food Delivery Drivers|P
Royalties|Royalties B&O
Sales of Goods to US Government|r
Sales to State/Local Government/Schools|R
Secretarial/Clerical/Stenographers|S
Software|R
Tanning Salons|R
Tattooing|R
Taverns|R,S,L
Taxis|P
Tour Operators|R,Travel agent and tour operator B&O
Travel Agents|Travel agent and tour operator B&O
Trucking/Transportation|P
Vending Machines|R
Veterinarians|S,R,L
Yard Maintenance|W,R`;
const NAMES: Record<string, string> = { S: 'Service and other activities B&O', R: 'Retailing B&O and retail sales tax', r: 'Retailing B&O', W: 'Wholesaling B&O', M: 'Manufacturing B&O', P: 'Public utility tax', L: 'Litter tax' };
export interface Activity { name: string; codes: string[]; taxes: string[] }
const make = (l: string): Activity => { const i = l.lastIndexOf('|'), codes = l.slice(i + 1).split(','); return { name: l.slice(0, i), codes, taxes: codes.map((c) => NAMES[c] ?? c) }; };
export const DOR_ACTIVITIES = LIST.split('\n').map(make);
/** For a business the list does not name: DOR's four main classifications. */
export const OTHER_ACTIVITIES = ['Other: sells goods to customers|R', 'Other: sells goods for resale|W', 'Other: makes products|M', 'Other: provides services|S'].map(make);
export const activity = (name?: string | null) => [...DOR_ACTIVITIES, ...OTHER_ACTIVITIES].find((a) => a.name === name) ?? null;
/** Work that L&I registers as contracting, and work where it depends on the job. */
export const CONTRACTOR = ['Construction', 'Remodeling', 'Painting', 'Handyman Services'], MAYBE_CONTRACTOR = ['Landscape/Lawn Maintenance/Gardeners', 'Yard Maintenance', 'New Construction Cleanup', 'Pressure Washing'];
