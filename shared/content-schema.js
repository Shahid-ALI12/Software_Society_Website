export const kinds = ['events', 'notices', 'posts', 'cabinet', 'gallery', 'alumni', 'featured', 'projects', 'research', 'credits', 'feedback'];
// Kinds that have a manual order (lower displayOrder shows first). The admin
// panel shows up/down buttons for these and the public site sorts by it.
export const orderedKinds = ['featured', 'projects', 'research', 'credits', 'feedback'];
export const fields = {
 // `status` is the admin's call on whether an event is still to come or already
 // happened — the website's "Upcoming" / "Past Highlights" tabs follow it.
 // Events saved before this field existed fall back to deriving it from `date`.
 events: { title: 'Title', date: 'Date (YYYY-MM-DD)', status: 'Event status (upcoming = will happen, past = already happened)', category: 'Category', location: 'Location', link: 'Apply / registration link (https://...)', applyDeadline: 'Apply deadline (optional — last day to register)', description: 'Description', image: 'Desktop photo (wide, 16:9, best 1600 x 900 px)', imageMobile: 'Mobile photo (portrait, 4:5, best 1080 x 1350 px, optional)', alt: 'Photo description', photos: 'Event photos (comma-separated image URLs)' },
 notices: { title: 'Title', alertBar: 'Top priority: yes = flag it and show it in the top bar, urgent = same but in red, empty or no = a normal update', category: 'Tag (e.g. Membership, Bootcamp)', date: 'Date (optional)', description: 'Update text', attachment: 'Attached document (upload a PDF, or paste a Google Drive / Docs share link)', attachmentName: 'Document name shown on the button (optional)' },
 posts: { title: 'Title', author: 'Author', description: 'Summary', body: 'Article', image: 'Photo URL', alt: 'Photo description' },
 // displayOrder lets the admin choose who appears first on the homepage
 // Core Executive Body strip and the Cabinet tab. Lower number = earlier.
 // placement controls WHERE the member shows: homepage, cabinet, or both.
 // row controls WHICH row on the cabinet page (1=top/president, 2=next, etc.).
 //   Members with the same row number appear in the same horizontal row,
 //   sorted by displayOrder. Row size = number of members in that row.
 // bio is a longer biography shown in a modal when the user clicks the photo.
 cabinet: { title: 'Full name', role: 'Position', message: 'Tagline (one short line, shown on the card, optional)', session: 'Session (2026-2027)', group: 'Group (core, exec or general)', category: 'Category section on the Cabinet page (e.g. Core Team, Heads, Members). People with the same category appear together', gender: 'Gender (picks the default photo when no photo is uploaded)', displayOrder: 'Display order (number, lower shows first)', placement: 'Show on (homepage, cabinet, both)', row: 'Row number on cabinet page (1=top)', bio: 'Biography (shown when photo is clicked)', image: 'Photo URL', alt: 'Photo description' },
 gallery: { title: 'Caption', image: 'Photo URL', alt: 'Photo description' },
 alumni: { title: 'Full name', batch: 'Batch', role: 'Role and company', linkedin: 'LinkedIn URL', image: 'Photo URL', alt: 'Photo description' },
 // Featured people shown on the landing-page leadership strip (HOD, Director, Patron, Dean, etc.).
 // `group` controls which tab the person appears under; `displayOrder` sorts within a tab.
 featured: { title: 'Full name', role: 'Position / title', group: 'Tab (e.g. hod, director, patron, dean)', tier: 'Section on Home (senior, junior or faculty)', message: 'Quote (optional, shown inside the bar)', bio: 'Biography (optional: shown when the card is clicked)', link: 'Faculty page link (https://..., optional)', displayOrder: 'Display order (number, lower shows first)', image: 'Photo URL', alt: 'Photo description' },
 // Others > Projects: society and student projects. `link` is an optional repo or demo page (https only).
 projects: { title: 'Project title', description: 'Description', team: 'Team members (comma-separated names, optional)', link: 'Repo or demo link (https://..., optional)', displayOrder: 'Display order (number, lower shows first)', image: 'Photo URL', alt: 'Photo description' },
 // Researches: their own section (Home shows up to 2 marked "yes"; the rest live under Others > Researches). Each research has its own page and photo gallery.
 research: { title: 'Research title', authors: 'Authors (comma-separated names)', supervisor: 'Supervisor (optional)', year: 'Year', category: 'Area (e.g. AI, Security, Web)', description: 'Short summary (shown on the cards)', body: 'Full write-up (abstract, method, results)', link: 'Paper or project link (https://..., optional)', homeFeatured: 'Show on the Home page (yes or no). Only the first 2 marked yes are shown', displayOrder: 'Display order (number, lower shows first)', image: 'Cover photo URL', alt: 'Photo description', photos: 'Research photos (the gallery on its page, up to 20)' },
 // Others > Credits: the people who built and maintain this website.
 credits: { title: 'Full name', role: 'Role (e.g. Developer, Designer)', semester: 'Semester (e.g. 6th, optional)', section: 'Section (e.g. A, B, optional)', quote: 'A short quote from this member (optional)', bio: 'About (shown on the portfolio page)', skills: 'Skills (comma-separated)', contributions: 'Work on this website (one point per line)', experience: 'Projects and experience (one per line)', education: 'Education (one per line)', achievements: 'Achievements (one per line)', github: 'GitHub link (https://...)', linkedin: 'LinkedIn link (https://www.linkedin.com/in/...)', email: 'Public email (optional, visible to everyone)', link: 'Portfolio or website link (https://..., optional)', displayOrder: 'Display order (number, lower shows first)', image: 'Photo URL', alt: 'Photo description' },
 // Approved visitor feedback shown on the Home page. Created by the server when an admin
 // approves a pending submission. Only these fields are ever public: no email, no IP.
 feedback: { title: 'Name', role: 'Role (e.g. Student, Alumni)', message: 'Feedback', rating: 'Rating (1 to 5, optional)', displayOrder: 'Display order on Home (number, lower shows first)' }
};
export const settingFields = {hero:'Homepage banner',campus:'Campus photo',lab:'Lab photo',society:'Society photo',campus4:'Campus photo 4 (optional)',campus5:'Campus photo 5 (optional)',campus6:'Campus photo 6 (optional)',ntuLogo:'NTU logo',societyLogo:'SE Society logo',daiLogo:'Department logo (DAI)',contactPhoto:'Contact page: admin / convener photo (portrait, 4:5, best 800 x 1000 px)'};
// Editable text fields for the About page. The HOD/Convener welcome message
// and biography used to live here as a fixed pair of hardcoded people — they
// are now just regular Department Leadership entries (the `featured` kind,
// managed entirely from the admin Leadership panel: see leadCard() in
// client/admin.js), so any number of leadership members can have a name,
// title, photo, quote and biography, not only these two. addDefaultLeaders()
// in client/admin.js still reads any already-saved hodName/hodMessage/...
// values directly from the settings document (bypassing this list) to
// migrate a site's existing data into the Leadership panel the first time
// an admin opens it — those old keys just aren't editable here any more.
export const settingTextFields = {aboutIntro:'About page: introduction',aboutVision:'About page: vision',aboutMission:'About page: mission',aboutNtu:'About page: NTU description',aboutDai:'About page: Department of AI description',aboutSociety:'About page: SE Society description',contactName:'Contact page: name shown under the photo',contactRole:'Contact page: role shown under the name',navColor:'Top bar colour (like #ffffff, leave empty for the default)',siteAnimations:'Small animations across the site (type on or off, empty means on)'};
// Featured-people tabs rendered on the landing page. Order here controls on-page order.
// The values are the labels shown in the UI; the keys are stored in the `group` field.
// Where a Leadership person appears on Home: Senior and Junior leadership are large bars (photo, name, role, quote);
// Faculty are the smaller cards, filterable by `group`.
export const featuredTiers = {senior:'Senior leadership',junior:'Junior leadership',faculty:'Faculty'};
export const featuredGroups = {hod:'HOD & Department',director:'Director & Faculty',patron:'Patrons',dean:'Dean Office',other:'Other'};
// Default Home leadership sections (shown above Faculty). An admin can rename these
// and add more from the Leadership panel; they are saved as settings.leadershipTiers
// (array of {key,label,style}), with "faculty" always reserved as a separate, fixed
// section. style 'bar' = one large photo bar per person (reserved for the first,
// "Top Leadership"-style section); 'card' = small cards, like the default Junior section.
export const defaultLeadershipTiers = [
  { key: 'senior', label: 'Top Leadership', style: 'bar' },
  { key: 'junior', label: 'Junior Leadership', style: 'card' }
];
// A leadership section key: short, URL/id-safe, and never the reserved "faculty" key.
export const tierKeyPattern = /^[a-z0-9_-]{1,40}$/i;

// Event categories: the key is stored, the label is shown to visitors.
export const eventCategories = {workshop:'Workshop',competition:'Competition',seminar:'Seminar',hackathon:'Hackathon',bootcamp:'Bootcamp',industry:'Freelancing & Industry',social:'Meetup & Social',other:'Other'};
export const cabinetGenders = {'':'Not set (neutral avatar)',male:'Male',female:'Female'};
