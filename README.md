# CST3144 - Backend Coursework

**Module:** CST3144 - Full Stack Development

**MISIS Number:** M01036986

This repository contains the Node.js and Express backend for the full-stack coursework.

## Run locally

```sh
npm start
```

## Demonstrate image middleware

Send these GET requests in Postman or open the URLs in a browser.

- `http://localhost:3000/images/Chess_Image.jpeg` returns `200` and displays the chess image.
- `http://localhost:3000/images/missing.jpeg` returns `404` with `Image file not found!`.

To perform the same actions on the deployed server the Render url must be used instead of the localhost address.