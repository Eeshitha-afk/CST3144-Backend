const express = require('express');
const path = require('path');
const MongoClient = require('mongodb').MongoClient;

const app = express();
const port = 3000;
const mongoUri = process.env.MONGO_URI;
const databaseName = 'CST3144_M01036986_AfterSchool';
const db = mongoUri ? new MongoClient(mongoUri).db(databaseName) : null;

app.use(function(req, res, next) {
    console.log(new Date().toISOString() + ' ' + req.method + ' ' + req.url);
    next();
});

const imagePath = path.resolve(__dirname, 'static');
app.use('/images', express.static(imagePath));

app.get('/', function(req, res) {
    res.send('CST3144 backend is running.');
});

app.get('/lessons', async function(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (!db) {
        res.status(503).json({ error: 'MongoDB is not configured.' });
        return;
    }

    try {
        const lessons = await db.collection('lesson').find({}).toArray();
        const results = lessons.map(function(lesson) {
            const subject = lesson.subject ?? lesson.topic;
            const spaces = lesson.spaces ?? lesson.space;

            // Include the field names used in the coursework's example response.
            return {
                id: lesson.id,
                topic: subject,
                subject: subject,
                location: lesson.location,
                price: lesson.price,
                space: spaces,
                spaces: spaces,
                rating: lesson.rating,
                icon: lesson.icon
            };
        });
        res.json(results);
    } catch (error) {
        console.error('Could not read lessons from MongoDB:', error.message);
        res.status(500).json({ error: 'Could not load lessons.' });
    }
});

app.use(function(req, res) {
    res.status(404).send('File not found!');
});

app.listen(port, function() {
    console.log('CST3144 backend listening on port ' + port);
});
