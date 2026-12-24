# Travel Map

An interactive travel visualization built with Next.js and Mapbox GL JS.

## Features

- **Gallery**: View travel locations with images
- **Scratch Map**: Highlight visited countries
- **Flights**: Visualize flight paths by year, or play a tour of the year on the globe
- **Game**: Guess countries from their borders

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file with your Mapbox credentials:
```
NEXT_PUBLIC_MAPBOX_TOKEN=your_token_here
NEXT_PUBLIC_MAPBOX_STYLE_ID=mapbox://styles/username/style_id
```

3. Run the development server:
```bash
npm run dev
```

## Adding photos

Photos live in `public/travel`. After adding some:

```bash
npm run placeholders
```

This saves each photo's size and a tiny blurred preview, shown while the photo loads. Builds do it automatically.

## Adding airlines

Add the airline to `src/data/airlines.ts`, and a square logo to `public/airlines`, named after it, like `aer-lingus.webp`.
