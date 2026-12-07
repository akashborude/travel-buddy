/** Edit these profiles to publish the team's details. Empty fields stay hidden. */
export interface TeamMember {
  id: string
  name: string
  role: string
  age: number | null
  contact: string
  email: string
  bio: string
  linkedin: string
  instagram: string
  photo: string
}

export const owner: TeamMember = {
  id: 'owner',
  name: 'Akash Borude',
  role: 'Owner, TravelBuddy Tours & Treks',
  age: null,
  contact: '+91 7028840530',
  email: 'akashborude21@gmail.com',
  bio: 'Akash brings his curiosity for technology and love of the outdoors to TravelBuddy Tours & Treks. Passionate about travelling, trekking and discovering new places, he enjoys the connections and shared experiences that make every journey memorable. Away from the trail, you’ll find that same enthusiasm in his love for cricket. Through TravelBuddy, he hopes to bring people together for adventures, good company and stories worth taking home.',
  linkedin: 'https://www.linkedin.com/in/akash-borude/',
  instagram: 'https://www.instagram.com/_that_happy_person_/',
  photo: '/team/owner-portrait.png',
}

// Replace empty strings with real details. Use a number for age, or leave null.
// Photo paths refer to files in public/team, e.g. '/team/leader-1.jpg'.
export const trekLeaders: TeamMember[] = [
  { id: 'leader-1', name: '', role: 'Trek leader', age: null, contact: '', email: '', bio: '', linkedin: '', instagram: '', photo: '' },
  { id: 'leader-2', name: '', role: 'Trek leader', age: null, contact: '', email: '', bio: '', linkedin: '', instagram: '', photo: '' },
  { id: 'leader-3', name: '', role: 'Trek leader', age: null, contact: '', email: '', bio: '', linkedin: '', instagram: '', photo: '' },
  { id: 'leader-4', name: '', role: 'Trek leader', age: null, contact: '', email: '', bio: '', linkedin: '', instagram: '', photo: '' },
  { id: 'leader-5', name: '', role: 'Trek leader', age: null, contact: '', email: '', bio: '', linkedin: '', instagram: '', photo: '' },
  { id: 'leader-6', name: '', role: 'Trek leader', age: null, contact: '', email: '', bio: '', linkedin: '', instagram: '', photo: '' },
  { id: 'leader-7', name: '', role: 'Trek leader', age: null, contact: '', email: '', bio: '', linkedin: '', instagram: '', photo: '' },
  { id: 'leader-8', name: '', role: 'Trek leader', age: null, contact: '', email: '', bio: '', linkedin: '', instagram: '', photo: '' },
]
