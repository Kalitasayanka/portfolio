export interface Project {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  category: 'ALL' | 'GAMES' | 'SHADERS' | 'ENGINES' | 'IITM LAB' | 'WEB';
  tags: string[];
  year: string;
  role: string;
  engine: string;
  status: string;
  image: string;
  cover?: string;
  accent: string;
  summary: string;
  challenge: string;
  solution: string;
  metrics: { label: string; value: string }[];
  techStack: string[];
  playUrl?: string;
  repoUrl?: string;
  defaultBranch?: string;
}

export const PROFILE = {
  // YouTube showreel queue (shuffled randomly on every page refresh).
  reelUrls: [
    'https://youtu.be/bJPxq6QogKE',
    'https://youtu.be/gqfLYIJMv7I',
    'https://youtu.be/K9pME-sLwCE',
    'https://youtu.be/Hkx2eZNWth8',
  ],
  githubUsername: 'Kalitasayanka', // Public repos from this GitHub handle auto-appear in Featured Work.
  fullName: 'Sayanka Kalita',
  locationLines: ['Guwahati / Chennai', 'India', 'IITM Student'],
  degreeTitle: 'IITM Student',
  university: 'Indian Institute of Technology Madras',
  availability: 'Open for Indie Collabs & Game Dev Internships',
  emails: {
    general: 'kalitasayanka421@gmail.com',
    collabs: 'kalitasayanka421@gmail.com',
  },
  socials: [
    { label: 'GitHub', href: 'https://github.com/Kalitasayanka' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/feed/foryou/' },
    { label: 'Instagram', href: 'https://www.instagram.com/_sayanka/' },
  ],
  journey: {
    introduction: [
      'I start with the way a game feels. How long should a jump hang in the air? What should a player see when they reach the top of a ridge? I sketch the route, then block it out with simple shapes.',
      'I test those ideas in small prototypes, then build out the terrain, lighting and movement in Unreal Engine and Unity. I play through the same route again to see what changed.',
    ],
    finalSmall: 'MATH TURNED INTO MOTION',
    finalBig: ['Let’s work', 'together!'],
  },
};

export const SKILLS = [
  {
    group: 'Game Engines & 3D',
    items: [
      'Unreal Engine 5',
      'Unity',
      'Blender',
      'Procedural Map Generation',
      'Godot 4',
      'RenderDoc',
      'Git',
    ],
  },
  {
    group: 'Graphics & GPU Compute',
    items: [
      'CUDA',
      'HLSL / GLSL',
      'Raymarching',
      'Three.js',
      'WebGL2',
      'Custom Post-FX',
      'Procedural VFX',
    ],
  },
  {
    group: 'Languages & CS',
    items: ['C++', 'C#', 'CUDA C/C++', 'Python', 'TypeScript', 'GLSL ES'],
  },
  {
    group: 'IITM Coursework',
    items: [
      'Linear Algebra',
      'Probability & Stats',
      'Machine Learning',
      'Pathfinding & Graphs',
      'PyTorch',
    ],
  },
];
