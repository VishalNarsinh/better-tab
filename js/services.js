export const scripts = {
  spotify: { id: "spotify", matches: ["https://open.spotify.com/*"], js: ["js/spotify-player.js"] },
  "prime": {
    "id": "prime",
    "matches": [
      "https://*.primevideo.com/*",
      "https://*.amazon.in/gp/video/*",
      "https://*.amazon.com/gp/video/*",
      "https://*.amazon.co.uk/gp/video/*",
      "https://*.amazon.de/gp/video/*",
      "https://*.amazon.ca/gp/video/*",
      "https://*.amazon.com.au/gp/video/*",
      "https://*.amazon.com.mx/gp/video/*",
      "https://*.amazon.co.jp/gp/video/*",
      "https://*.amazon.fr/gp/video/*",
      "https://*.amazon.es/gp/video/*",
      "https://*.amazon.it/gp/video/*"
    ],
    "js": [
      "js/watch-prime.js"
    ]
  },
  "netflix": {
    "id": "netflix",
    "matches": [
      "https://www.netflix.com/*"
    ],
    "js": [
      "js/watch-core.js",
      "js/watch-netflix.js"
    ]
  },
  "hotstar": {
    "id": "hotstar",
    "matches": [
      "https://*.hotstar.com/*",
      "https://*.jiohotstar.com/*"
    ],
    "js": [
      "js/watch-core.js",
      "js/watch-hotstar.js"
    ]
  }
};
