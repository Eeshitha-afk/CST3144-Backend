# CST3144 - Backend Coursework

**Module:** CST3144 - Full Stack Development

**MISIS Number:** M01036986

This is the Node.js and Express backend for the after-school lessons website. It reads lessons from MongoDB Atlas, saves orders, and serves a chess image for the static file demo.


The backend uses the `CST3144_M01036986_AfterSchool` database. Lessons are stored in the `lesson` collection and orders are stored in the `order` collection. The server logs each request's time, method, and URL in the terminal.

## API routes

Use `http://localhost:3000` as the base URL when testing locally in Postman.

| Request | What it does |
| --- | --- |
| `GET /` | Shows that the server is running. |
| `GET /lessons` | Returns all lessons from MongoDB. |
| `GET /teachers` | Returns teachers with their names and assigned lesson IDs. |
| `GET /teachers/:id/lessons` | Returns the lessons assigned to a teacher by numeric teacher ID. |
| `POST /orders` | Saves an order and returns its ID with status `201`. |
| `PUT /lessons/:id` | Takes the lesson's numeric ID and a JSON body with the fields to update. See the current issue below. |
| `GET /images/Chess_Image.jpeg` | Displays the chess image. |

### Save an order

In Postman, send a `POST` request to `/orders` with a raw JSON body like this.

```json
{
  "firstName": "Amina",
  "lastName": "Khan",
  "phone": "0501234567",
  "lessonIDs": [1007, 1007]
}
```

Each ID counts as one space in the order, so the example saves an order for two spaces on lesson `1007`.

### Update a lesson

To set lesson `1007` to exactly three available spaces, the request is `PUT /lessons/1007` with this JSON body.

```json
{
  "spaces": 3
}
```

Use an ID from `GET /lessons` when testing.

### Teachers
Send `GET /teachers` in Postman to see the teachers and their numeric IDs. Send `GET /teachers/1/lessons` to see the current lesson records assigned to teacher 1.

## Demonstrate image middleware

Send these GET requests in Postman or open the URLs in a browser.

- `http://localhost:3000/images/Chess_Image.jpeg` returns `200` and displays the chess image.
- `http://localhost:3000/images/missing.jpeg` returns `404` with `Image file not found!`.

When testing on Render, the deployed backend URL should be used in place of `http://localhost:3000`.
