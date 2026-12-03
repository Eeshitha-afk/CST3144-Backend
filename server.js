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

app.use('/lessons/:id', function(req, res, next) {
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'PUT');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.sendStatus(204);
        return;
    }

    next();
});

app.put('/lessons/:id', express.json(), async function(req, res) {
    if (!db) {
        res.status(503).json({ error: 'MongoDB is not configured.' });
        return;
    }

    const id = Number(req.params.id);
    if (!/^[0-9]+$/.test(req.params.id) || !Number.isSafeInteger(id) || id < 1) {
        res.status(400).json({ error: 'Provide a valid lesson ID.' });
        return;
    }
    
    // topic, space i use subject, spaces

    const changes = req.body;

    const fields = Object.keys(changes);
    const validChanges = fields.length > 0 && fields.every(function(field) {
        const value = changes[field];
        // some basic validatuion
        switch (field) {
            case 'subject':
            case 'location':
            case 'icon': // subject location and icon are grouped as they are all strings
                return typeof value === 'string' && value.trim() !== '';
            case 'price':
                return Number.isFinite(value) && value >= 0;
            case 'spaces':
                return Number.isSafeInteger(value) && value >= 0;
            case 'rating':
                return Number.isInteger(value) && value >= 0 && value <= 5;
            default:
                return false;
        }
    });

    if (!validChanges) {
        res.status(400).json({ error: 'Provide a valid subject, location, price, spaces, rating or icon.' });
        return;
    }

    try {
        const result = await db.collection('lesson').updateOne({ id: id }, { $set: changes });

        if (result.matchedCount === 0) {
            res.status(404).json({ error: 'Lesson not found.' });
            return;
        }

        res.json({ message: 'Lesson updated.' });
    } catch (error) {
        console.error('Could not update lesson in MongoDB:', error.message);
        res.status(500).json({ error: 'Could not update lesson.' });
    }
});

app.use(function(req, res) {
    res.status(404).send('File not found!');
});

app.listen(port, function() {
    console.log('CST3144 backend listening on port ' + port);
});