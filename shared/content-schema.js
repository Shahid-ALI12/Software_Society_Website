export const kinds = ['events', 'notices', 'posts', 'cabinet', 'gallery', 'alumni', 'featured', 'projects', 'credits', 'feedback'];
// Kinds that have a manual order (lower displayOrder shows first). The admin
// panel shows up/down buttons for these and the public site sorts by it.
export const orderedKinds = ['featured', 'projects', 'credits', 'feedback'];
export const fields = {
 // `status` is the admin's call on whether an event is still to come or already
 // happened — the website's "Upcoming" / "Past Highlights" tabs follow it.
 // Events saved before this field existed fall back to deriving it from `date`.
 events: { title: 'Title', date: 'Date (YYYY-MM-DD)', status: 'Event status (upcoming = will happen, past = already happened)', category: 'Category', location: 'Location', link: 'Apply / registration link (https://...)', applyDeadline: 'Apply deadline (optional — last day to register)', description: 'Description', image: 'Photo URL', alt: 'Photo description', photos: 'Event photos (comma-separated image URLs)' },
 notices: { title: 'Title', category: 'Tag (e.g. Membership, Bootcamp)', date: 'Date (optional)', description: 'Update text', attachment: 'Attached document (upload a PDF, or paste a Google Drive / Docs share link)', attachmentName: 'Document name shown on the button (optional)' },
 posts: { title: 'Title', author: 'Author', description: 'Summary', body: 'Article', image: 'Photo URL', alt: 'Photo description' },
 // displayOrder lets the admin choose who appears first on the homepage
 // Core Executive Body strip and the Cabinet tab. Lower number = earlier.
 // placement controls WHERE the member shows: homepage, cabinet, or both.
 // row controls WHICH row on the cabinet page (1=top/president, 2=next, etc.).
 //   Members with the same row number appear in the same horizontal row,
 //   sorted by displayOrder. Row size = number of members in that row.
 // bio is a longer biography shown in a modal when the user clicks the photo.
 cabinet: { title: 'Full name', role: 'Position', session: 'Session (2026-2027)', group: 'Group (core, exec or general)', gender: 'Gender (picks the default photo when no photo is uploaded)', displayOrder: 'Display order (number, lower shows first)', placement: 'Show on (homepage, cabinet, both)', row: 'Row number on cabinet page (1=top)', bio: 'Biography (shown when photo is clicked)', image: 'Photo URL', alt: 'Photo description' },
 gallery: { title: 'Caption', image: 'Photo URL', alt: 'Photo description' },
 alumni: { title: 'Full name', batch: 'Batch', role: 'Role and company', linkedin: 'LinkedIn URL', image: 'Photo URL', alt: 'Photo description' },
 // Featured people shown on the landing-page leadership strip (HOD, Director, Patron, Dean, etc.).
 // `group` controls which tab the person appears under; `displayOrder` sorts within a tab.
 featured: { title: 'Full name', role: 'Position / title', group: 'Tab (e.g. hod, director, patron, dean)', message: 'Featured quote (optional: shows a message block on Home)', bio: 'Biography (optional: shown when the card is clicked)', link: 'Faculty page link (https://..., optional)', displayOrder: 'Display order (number, lower shows first)', image: 'Photo URL', alt: 'Photo description' },
 // Others > Projects: society and student projects. `link` is an optional repo or demo page (https only).
 projects: { title: 'Project title', description: 'Description', team: 'Team members (comma-separated names, optional)', link: 'Repo or demo link (https://..., optional)', displayOrder: 'Display order (number, lower shows first)', image: 'Photo URL', alt: 'Photo description' },
 // Others > Credits: the people who built and maintain this website.
 credits: { title: 'Full name', role: 'Role (e.g. Developer, Designer)', semester: 'Semester (e.g. 6th, optional)', section: 'Section (e.g. A, B, optional)', quote: 'A short quote from this member (optional)', link: 'GitHub, LinkedIn or portfolio link (https://..., optional)', displayOrder: 'Display order (number, lower shows first)', image: 'Photo URL', alt: 'Photo description' },
 // Approved visitor feedback shown on the Home page. Created by the server when an admin
 // approves a pending submission. Only these fields are ever public: no email, no IP.
 feedback: { title: 'Name', role: 'Role (e.g. Student, Alumni)', message: 'Feedback', rating: 'Rating (1 to 5, optional)', displayOrder: 'Display order on Home (number, lower shows first)' }
};
export const settingFields = {hero:'Homepage banner',hod:'HOD portrait',convenier:'Convener portrait',campus:'Campus photo',lab:'Lab photo',society:'Society photo',campus4:'Campus photo 4 (optional)',campus5:'Campus photo 5 (optional)',campus6:'Campus photo 6 (optional)',ntuLogo:'NTU logo',societyLogo:'SE Society logo',daiLogo:'Department logo (DAI)'};
// Editable text fields stored alongside the photo settings so the HOD and
// Convener blocks on the homepage are data-driven instead of being hardcoded
// into index.html. Each person gets a name, title, message AND a longer
// biography shown in a modal when their photo is clicked.
export const settingTextFields = {hodName:'HOD name',hodTitle:'HOD title',hodMessage:'HOD welcome message',hodBio:'HOD biography (shown when photo is clicked)',hodLink:'HOD faculty page URL (shown as "For More Details" link)',convenierName:'Convener name',convenierTitle:'Convener title',convenierMessage:'Convener message',convenierBio:'Convener biography (shown when photo is clicked)',convenierLink:'Convener faculty page URL (shown as "For More Details" link)',aboutIntro:'About page: introduction',aboutVision:'About page: vision',aboutMission:'About page: mission',aboutNtu:'About page: NTU description',aboutDai:'About page: Department of AI description',aboutSociety:'About page: SE Society description'};
// Featured-people tabs rendered on the landing page. Order here controls on-page order.
// The values are the labels shown in the UI; the keys are stored in the `group` field.
export const featuredGroups = {hod:'HOD & Department',director:'Director & Faculty',patron:'Patrons',dean:'Dean Office',other:'Other'};

// Event categories: the key is stored, the label is shown to visitors.
export const eventCategories = {workshop:'Workshop',competition:'Competition',seminar:'Seminar',hackathon:'Hackathon',bootcamp:'Bootcamp',industry:'Freelancing & Industry',social:'Meetup & Social',other:'Other'};
export const cabinetGenders = {'':'Not set (neutral avatar)',male:'Male',female:'Female'};
