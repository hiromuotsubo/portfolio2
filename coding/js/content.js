export const chapters = [
  {
    name: "Introduction",
    title: "Hiromu Otsubo",
    paragraphs: [
      "I build websites in Nagano, Japan. My research into how landscapes evoke awe shapes the way I design.",
      "I enjoy taking photographs of the landscapes and little moments I discover around me.",
      "Here are some of the photographs I’ve taken around Nagano.",
    ],
  },
  {
    name: "Curiosity",
    title: "The Little Questions Behind Everyday Things.",
    paragraphs: [
      "I’ve always enjoyed discovering the intentions behind the little design choices we encounter in everyday life.",
      "For example, have you noticed how watches in advertisements often show 10:10? The hands can look like a smile, giving the watch a friendlier impression.",
    ],
  },
  {
    name: "Awe",
    title: "Beyond the Walls, Into a Wider World.",
    paragraphs: [
      "During my master’s degree, I researched how virtual reality could create a feeling of awe.",
      "I designed a VR experience where a narrow corridor opened into a vast, snow-covered mountain landscape.",
      "Through this work, I explored how carefully designed VR experiences could influence human emotions.",
    ],
  },
  {
    name: "Discovery",
    title: "The Same Information, A Different Impression.",
    paragraphs: [
      "Later, while comparing company websites during my job search, I noticed how differently they could make me feel.",
      "Even when websites presented similar information, their colors, images, layouts, and content order could leave very different impressions.",
      "That’s when I became interested in web design as a way to shape how people understand and experience information.",
    ],
  },
  {
    name: "Creation",
    portraitByPassage: { 2: "works" },
    title: "From Noticing Design to Designing Websites.",
    paragraphs: [
      "After starting my career, I wanted to create designs of my own, so I began studying web design alongside my full-time job.",
      "Through personal projects like Journey and MOTPRI, I’m learning to design websites with visitors in mind—what they’re looking for and how to communicate each site’s message and appeal clearly.",
      "Open Work to explore all four projects.",
    ],
  },
  {
    name: "Behind This Site",
    readingIntro: "In the animated version, the shadows follow your scrolling.",
    portraitByPassage: { 1: "departure", 2: "clouds" },
    title: "There’s a Purpose Behind Every Detail.",
    paragraphs: [
      "The shadows follow your scrolling, so you can explore the story at your own pace.",
      "The portrait puts a face to the work. The idea was partly inspired by the living portraits in Harry Potter.",
      "Also inspired by the storytelling of Soarin’, I wanted these small interactions to make the experience more engaging without making it harder to understand.",
    ],
  },
  {
    name: "What’s Next",
    title: "Still Curious. Still Creating.",
    paragraphs: [
      "I want to keep creating websites that communicate clearly and become better through learning, feedback, and experimentation.",
      "Thank you for exploring my story. If something here caught your interest, I’d love to hear from you.",
    ],
  },
];

export const works = [
  {
    id: "journey",
    title: "Journey",
    description:
      "I built a narrow 3D path that opens onto Kamikochi’s peaks, so you can feel the valley’s scale from home.",
    url: "https://www.hiromuotsubo.com/",
  },
  {
    id: "motpri",
    title: "MOTPRI",
    description:
      "To give the printer a sense of scale, I show it in everyday settings as you scroll.",
    url: "https://motpri.vercel.app/en",
  },
  {
    id: "reday",
    title: "re:day",
    description: "re:day picks two photos at random from your favorites, bringing back memories you might never think to look for.",
    url: "https://hiromuotsubo.me/apps/re-day/index.html",
  },
  {
    id: "kissa",
    title: "KISSA OME",
    description: "I love making omurice. On this practice site, a splash of ketchup draws your eye down the page.",
    url: "./works/kissa-ome/index.html",
  },
];

// Left-to-right order of the two project screens in the Creation chapter.
export const creationWorks = ["journey", "motpri"].map((id) =>
  works.find((work) => work.id === id),
);

export const contact = {
  title: "Let’s Keep in Touch.",
  description:
    "Whether it’s about web design, research, or simply sharing ideas, I’d love to hear from you.",
  email: "hiromu.otsubo.design@gmail.com",
  scholar: "https://scholar.google.com/citations?user=xiwv18wAAAAJ&hl=ja",
};
