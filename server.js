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

app.use('/images', function(req, res) {
    res.status(404);
    res.send('Image file not found!');
});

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

app.use('/orders', function(req, res, next) {
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'POST');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.sendStatus(204);
        return;
    }

    next();
});

app.post('/orders', express.json(), async function(req, res) {
    if (!db) {
        res.status(503).json({ error: 'MongoDB is not configured.' });
        return;
    }

    const { firstName, lastName, phone, lessonIDs } = req.body || {};
    const validName = typeof firstName === 'string' && /^[A-Za-z]+$/.test(firstName) && typeof lastName === 'string' && /^[A-Za-z]+$/.test(lastName);
    const validPhone = typeof phone === 'string' && /^[0-9]+$/.test(phone);
    const validLessons = Array.isArray(lessonIDs) && lessonIDs.length > 0 && lessonIDs.every(function(id) {
        return Number.isSafeInteger(id) && id > 0;
    });

    if (!validName || !validPhone || !validLessons) {
        res.status(400).json({ error: 'Provide a valid first name, last name, phone number and lesson IDs.' });
        return;
    }

    // The cart contains one lesson ID for each space booked.
    const order = {
        name: firstName + ' ' + lastName,
        phone: phone,
        lessonIDs: lessonIDs,
        spaces: lessonIDs.length
    };

    try {
        const result = await db.collection('order').insertOne(order);
        res.status(201).json({ orderId: result.insertedId });
    } catch (error) {
        console.error('Could not save order to MongoDB:', error.message);
        res.status(500).json({ error: 'Could not save order.' });
    }
});

app.use(function(req, res) {
    res.status(404).send('File not found!');
});

app.listen(port, function() {
    console.log('CST3144 backend listening on port ' + port);
});