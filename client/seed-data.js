// Sample content shown until the society publishes its own.
// Edit freely: these entries are only displayed for a section while it has NO
// published items in the database. Publishing your first real item in the admin
// panel replaces that section's samples automatically.
// Set showSeedData to false to switch all samples off.
export const showSeedData = true;

const img = '/assets/event-placeholder.svg';
const item = (id, data) => ({ id: 'seed-' + id, data });

export const seedEvents = [
  item('event-summit', { title: 'Freelancing and AI Summit 2026', date: '2026-11-20', status: 'past', category: 'industry', location: 'NTU Faisalabad', link: '', description: 'A full-day summit on building a freelance career and using AI tools in real client work, with talks, live demos and open Q&A.', image: img, alt: 'Freelancing and AI Summit 2026', photos: '' }),
  item('event-logo', { title: 'Collaborative Logo-Design Competition', date: '2026-10-14', status: 'past', category: 'competition', location: 'NTU Faisalabad', link: '', description: 'Teams of students worked together to design a logo from a short brief, then presented their concepts to a panel of judges.', image: img, alt: 'Collaborative Logo-Design Competition', photos: '' }),
  item('event-git', { title: 'Hands-On Git & GitHub Workshop', date: '2026-09-23', status: 'past', category: 'workshop', location: 'NTU Faisalabad', link: '', description: 'A practical workshop on version control: branching, pull requests, code review and collaborating on a shared repository.', image: img, alt: 'Hands-On Git and GitHub Workshop', photos: '' })
];

// Two more samples so every section (Upcoming and Past) and more categories show up.
seedEvents.unshift(item('event-bootcamp', { title: 'Web Development Bootcamp: Spring Intake', date: '2027-01-20', status: 'upcoming', category: 'bootcamp', location: 'NTU Faisalabad', link: '', description: 'A hands-on bootcamp covering HTML, CSS, JavaScript and building your first full web application with a team.', image: img, alt: 'Web Development Bootcamp', photos: '' }));
seedEvents.push(item('event-meetup', { title: 'New Member Orientation & Meetup', date: '2026-09-05', status: 'past', category: 'social', location: 'NTU Faisalabad', link: '', description: 'An introduction to the society, its teams and upcoming activities, followed by an open meetup for new and existing members.', image: img, alt: 'New Member Orientation and Meetup', photos: '' }));

export const seedNotices = [
  item('notice-membership', { title: 'Membership & Cabinet Drive', category: 'Membership', date: '2026-12-08', description: 'Applications are open for SE Society membership and for roles in the next cabinet. Students from all semesters can apply through the society before the deadline announced by the cabinet.' }),
  item('notice-bootcamp', { title: 'Upcoming Technical Bootcamp Registration', category: 'Bootcamp', date: '2026-12-03', description: 'Registration for the next technical bootcamp is now open. Seats are limited, so register early and bring your own laptop on the day.' }),
  item('notice-lab', { title: 'Lab Access Hours During Mid-Term Week', category: 'Notice', date: '2026-11-26', description: 'Society sessions that need the computer lab will run in the evening slots during mid-term week. Check with the cabinet for your session time.' })
];

const person = (session, group, row, order, title, role, gender) => item('cab-' + session + '-' + order, { title, role, session, group, row: String(row), displayOrder: String(order), placement: 'both', gender, bio: '', image: '', alt: '' });
export const seedCabinet = [
  person('2025-2026', 'core', 1, 1, 'Usman Ghani', 'President', 'male'),
  person('2025-2026', 'core', 2, 2, 'Fatima Zahra', 'Vice President', 'female'),
  person('2025-2026', 'core', 2, 3, 'Bilal Ahmad', 'General Secretary', 'male'),
  person('2025-2026', 'exec', 3, 4, 'Ali Hamza', 'Technical Lead', 'male'),
  person('2025-2026', 'exec', 3, 5, 'Zoha Nisar', 'Media Lead', 'female'),
  person('2024-2025', 'core', 1, 1, 'Shahid Iqbal', 'President', 'male'),
  person('2024-2025', 'core', 2, 2, 'Maryam Khan', 'Vice President', 'female'),
  person('2024-2025', 'core', 2, 3, 'Zaid Arshad', 'General Secretary', 'male'),
  person('2024-2025', 'exec', 3, 4, 'Noman Ali', 'Technical Lead', 'male'),
  person('2024-2025', 'exec', 3, 5, 'Iqra Parvez', 'Media Lead', 'female')
];

export const seedFeatured = [
  item('feat-hod', { title: 'Dr. Muhammad Asif', role: 'Head of Department, NTU Faisalabad', group: 'hod', displayOrder: '1', image: '', alt: '' }),
  item('feat-convener', { title: 'Dr. Muhammad Naeem', role: 'Program Director BSCS and Convener, SE Society', group: 'director', displayOrder: '1', image: '', alt: '' })
];

export const seedPosts = [
  item('post-gsoc', { title: 'Navigating Open Source: A GSoC Guide', author: 'Hamza Malik', description: 'How NTU software engineering students can prepare for international open-source mentorship programs.', body: 'Open source is one of the best ways to learn how real software is built. Start small: read the contribution guide, pick a documentation or "good first issue" task, and ask questions early. Programs such as Google Summer of Code reward steady, visible contributions over last-minute applications.', image: '', alt: '' }),
  item('post-ai', { title: 'AI and Software Architecture Trends', author: 'Ayesha Tariq', description: 'A look at how language models are being added to modern web applications and services.', body: 'Adding an AI feature is rarely only a model call. It also needs good boundaries, caching, monitoring and a plan for when the model is wrong. This post walks through simple patterns that keep AI features reliable and testable.', image: '', alt: '' }),
  item('post-web', { title: 'Building Scalable Web Apps with React and Tailwind', author: 'Zain Ul Abideen', description: 'Practical habits for clean state management and reusable interface components.', body: 'Keep state close to where it is used, split large components early, and write small reusable pieces. A consistent design system makes a growing interface much easier to maintain.', image: '', alt: '' })
];

export const seedAlumni = [
  item('alumni-1', { title: 'Shahmir Khan', batch: '2019-2023', role: 'Full-Stack Engineer', linkedin: '', image: '', alt: '' }),
  item('alumni-2', { title: 'Zoya Fatima', batch: '2018-2022', role: 'DevOps Engineer', linkedin: '', image: '', alt: '' }),
  item('alumni-3', { title: 'Hamza Rauf', batch: '2020-2024', role: 'Machine Learning Engineer', linkedin: '', image: '', alt: '' })
];

export const seedContent = { events: seedEvents, notices: seedNotices, posts: seedPosts, cabinet: seedCabinet, gallery: [], alumni: seedAlumni, featured: seedFeatured };
