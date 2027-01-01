// Fixture de desenvolvimento — não é dado real. Copie para data/radar-data.js para testar o site sem chave.
const at = (diasAtras) => new Date(Date.now() - diasAtras * 86400000).toISOString();

window.RADAR_DATA = {
  meta: {
    generatedAt: new Date().toISOString(),
    quotaUsed: 4310,
    totals: { videos: 13, outliers3x: 10, channels: 10, niches: 9 },
  },
  niches: [
    { id: "true-crime", name: "True Crime", description: "Crimes reais, casos sem solução e investigações." },
    { id: "history", name: "História", description: "Documentários e histórias de eventos, impérios e figuras do passado." },
    { id: "mysteries", name: "Mistérios & Paranormal", description: "Mistérios sem solução, fenômenos estranhos e paranormal." },
    { id: "space", name: "Espaço & \"E se…\"", description: "Espaço, astronomia e cenários hipotéticos do tipo \"e se…\"." },
    { id: "science-tech", name: "Ciência & Tecnologia", description: "Ciência, física, tecnologia e histórias de IA." },
    { id: "nature", name: "Natureza & Biologia", description: "Animais, biologia, evolução e vida selvagem." },
    { id: "finance-business", name: "Finanças & Negócios", description: "Finanças pessoais, economia e histórias de empresas." },
    { id: "motivation", name: "Motivação & Filosofia", description: "Estoicismo, filosofia prática e mentalidade." },
    { id: "gaming-lore", name: "Games & Lore", description: "Lore de games, documentários e histórias da indústria." },
    { id: "horror-stories", name: "Terror & Histórias", description: "Histórias de terror, creepypastas e narrativas assustadoras." },
  ],
  videos: [
    {
      id: "v01", title: "The Lost City Buried Under the Amazon", channelId: "c01", channelTitle: "Ancient Files", channelSubs: 18400,
      niche: "history", niches: ["history"], publishedAt: at(3.75), durationSeconds: 1320, isShort: false,
      views: 512000, likes: 10, comments: 1, outlier: 11.4, vpd: 128000,
    },
    {
      id: "v02", title: "What If the Sun Went Out for 30 Days?", channelId: "c02", channelTitle: "Deep Orbit", channelSubs: 4200,
      niche: "space", niches: ["space", "history"], publishedAt: at(1.96), durationSeconds: 900, isShort: false,
      views: 310000, likes: 10, comments: 1, outlier: 18.2, vpd: 155000,
    },
    {
      id: "v03", title: "The Killer Who Left a Riddle in the Mail", channelId: "c03", channelTitle: "Cold Case Files Daily", channelSubs: 88000,
      niche: "true-crime", niches: ["true-crime"], publishedAt: at(7.88), durationSeconds: 1800, isShort: false,
      views: 410000, likes: null, comments: null, outlier: 5.6, vpd: 58600,
    },
    {
      id: "v04", title: "This Animal Survives Being Frozen Solid", channelId: "c04", channelTitle: "Wild Facts Shorts", channelSubs: 9200,
      niche: "nature", niches: ["nature"], publishedAt: at(1.04), durationSeconds: 45, isShort: true,
      views: 1250000, likes: 10, comments: 1, outlier: 9.8, vpd: 325000,
    },
    {
      id: "v05", title: "Rome's Most Insane Engineering Secret", channelId: "c01", channelTitle: "Ancient Files", channelSubs: 18400,
      niche: "history", niches: ["history"], publishedAt: at(2.92), durationSeconds: 52, isShort: true,
      views: 640000, likes: 10, comments: 1, outlier: 7.1, vpd: 213333,
    },
    {
      id: "v06", title: "The Entire Stock Market Explained in 12 Minutes", channelId: "c05", channelTitle: "Money Compass", channelSubs: 250000,
      niche: "finance-business", niches: ["finance-business"], publishedAt: at(15.79), durationSeconds: 720, isShort: false,
      views: 380000, likes: 10, comments: 1, outlier: 2.4, vpd: 23750,
    },
    {
      id: "v07", title: "The Man Who Sold the Moon Twice", channelId: "c05", channelTitle: "Money Compass", channelSubs: 250000,
      niche: "finance-business", niches: ["finance-business"], publishedAt: at(18.79), durationSeconds: 840, isShort: false,
      views: 120000, likes: 10, comments: 1, outlier: 2.1, vpd: 6300,
    },
    {
      id: "v08", title: "Why the Megalodon Disappeared", channelId: "c06", channelTitle: "Deep Blue Docs", channelSubs: null,
      niche: "nature", niches: ["nature"], publishedAt: at(12.71), durationSeconds: 1020, isShort: false,
      views: 700000, likes: 10, comments: 1, outlier: 14.7, vpd: 53846,
    },
    {
      id: "v09", title: "The Stoic Rule That Rewires Your Brain", channelId: "c07", channelTitle: "Quiet Mind", channelSubs: 15000,
      niche: "motivation", niches: ["motivation"], publishedAt: at(1.63), durationSeconds: 58, isShort: true,
      views: 210000, likes: 10, comments: 1, outlier: 6.2, vpd: 105000,
    },
    {
      id: "v10", title: "The Game Update That Broke Everything", channelId: "c08", channelTitle: "Lorekeeper", channelSubs: 31000,
      niche: "gaming-lore", niches: ["gaming-lore"], publishedAt: at(8.54), durationSeconds: 1140, isShort: false,
      views: 190000, likes: 10, comments: 1, outlier: 3.3, vpd: 21111,
    },
    {
      id: "v11", title: "The Creepy Story of the Midnight Train", channelId: "c09", channelTitle: "After Dark Tales", channelSubs: 7600,
      niche: "horror-stories", niches: ["horror-stories"], publishedAt: at(5.46), durationSeconds: 780, isShort: false,
      views: 98000, likes: 10, comments: 1, outlier: 12.8, vpd: 19600,
    },
    {
      id: "v12", title: "The Creature That Lives Below the Ice", channelId: "c06", channelTitle: "Deep Blue Docs", channelSubs: null,
      niche: "nature", niches: ["nature"], publishedAt: at(29.0), durationSeconds: 690, isShort: false,
      views: 90000, likes: 10, comments: 1, outlier: 2.0, vpd: 3103,
    },
    {
      id: "invalid-id-000", title: "Broken Thumbnail Test Video", channelId: "c10", channelTitle: "Thumb Test", channelSubs: 3000,
      niche: "science-tech", niches: ["science-tech"], publishedAt: at(4.0), durationSeconds: 600, isShort: false,
      views: 40000, likes: 10, comments: 1, outlier: 4.0, vpd: 10000,
    },
  ],
};
