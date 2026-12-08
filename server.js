const express = require('express');
const path = require('path');
const { MongoClient } = require('mongodb');

const app = express();
const port = 3000;
const mongoUri = process.env.MONGO_URI;
const databaseName = 'CST3144_M01036986_AfterSchool';
let db;

app.use(function(req, res, next) {
    console.log(new Date().toISOString() + ' ' + req.method + ' ' + req.url);
    next();
});

app.use(function(req, res, next) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS, POST, PUT');
    res.setHeader('Access-Control-Allow-Headers', 'Origin, Accept, X-Requested-With, Content-Type');

    if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
    }

    next();
});

app.use(express.json());

const imagePath = path.resolve(__dirname, 'static');
app.use('/images', express.static(imagePath));

app.use('/images', function(req, res) {
    res.status(404);
    res.send('Image file not found!');
});

const client = new MongoClient(mongoUri);

async function getLessons(filter = {}) {
    const lessons = await db.collection('lesson').find(filter).toArray();
    return lessons.map(function(lesson) {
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
}

async function startServer() {

    try {
        await client.connect();
        console.log('Connected successfully to MongoDB');
        db = client.db(databaseName);

        app.get('/', (req, res) => {
            res.send('CST3144 backend is running.');
        });

        app.get('/lessons', async (req, res, next) => {
            try {
                res.json(await getLessons());
            } catch (error) {
                next(error);
            }
        });

        app.get('/teachers', async (req, res, next) => {
            try {
                const teachers = await db.collection('teacher')
                    .find({}, { projection: { _id: 0 } })
                    .sort({ id: 1 })
                    .toArray();
                res.json(teachers);
            } catch (error) {
                next(error);
            }
        });

        app.get('/teachers/:id/lessons', async (req, res, next) => {
            const id = Number(req.params.id);
            if (!/^[0-9]+$/.test(req.params.id) || !Number.isSafeInteger(id) || id < 1) {
                return res.status(400).json({ error: 'Provide a valid teacher ID.' });
            }

            try {
                const teacher = await db.collection('teacher').findOne({ id: id });
                if (!teacher) {
                    return res.status(404).json({ error: 'Teacher not found.' });
                }

                // Use the teacher's lesson IDs to get the current lesson details.
                const lessons = await getLessons({ id: { $in: teacher.lessonIDs } });
                res.json(lessons);
            } catch (error) {
                next(error);
            }
        });

        app.get('/search', async (req, res, next) => {
            const { q = '', cart = '' } = req.query;
            if (typeof q !== 'string') {
                return res.status(400).json({ error: 'Provide a single search term.' });
            }
            if (typeof cart !== 'string') {
                return res.status(400).json({ error: 'Provide one cart list.' });
            }

            const cartIds = cart === '' ? [] : cart.split(',');
            const spacesInCart = {};
            for (const id of cartIds) {
                const lessonId = Number(id);
                if (!/^[0-9]+$/.test(id) || !Number.isSafeInteger(lessonId) || lessonId < 1) {
                    return res.status(400).json({ error: 'Cart must contain comma-separated lesson IDs.' });
                }
                spacesInCart[lessonId] = (spacesInCart[lessonId] || 0) + 1;
            }

            try {
                const search = q.trim().toLowerCase();
                const lessons = await getLessons();
                const results = lessons.filter(function(lesson) {
                    const subject = String(lesson.subject ?? '').toLowerCase();
                    const location = String(lesson.location ?? '').toLowerCase();
                    const price = String(lesson.price ?? '');
                    const cartCount = spacesInCart[lesson.id] || 0;
                    // Use the spaces shown to this shopper when matching the search.
                    const spaces = cartCount > 0 && lesson.spaces != null
                        ? String(lesson.spaces - cartCount)
                        : String(lesson.spaces ?? '');

                    return subject.includes(search) || location.includes(search) || price.includes(search) || spaces.includes(search);
                });
                res.json(results);
            } catch (error) {
                next(error);
            }
        });

        app.post('/orders', async (req, res, next) => {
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
                const spacesNeeded = {};
                for (const id of lessonIDs) {
                    spacesNeeded[id] = (spacesNeeded[id] || 0) + 1;
                }

                for (const id of Object.keys(spacesNeeded)) {
                    const lesson = await db.collection('lesson').findOne({ id: Number(id) });
                    if (!lesson) {
                        return res.status(404).json({ error: 'Lesson not found.' });
                    }

                    const spaces = lesson.spaces ?? lesson.space;
                    if (!Number.isSafeInteger(spaces) || spaces < spacesNeeded[id]) {
                        return res.status(400).json({ error: 'Not enough spaces for lesson ' + id + '.' });
                    }
                }

                // to order collection
                const result = await db.collection('order').insertOne(order);
                res.status(201).json({ orderId: result.insertedId });
            } catch (error) {
                next(error);
            }
        });

        app.get('/enrolment/:lessonid', async (req, res, next) => {
            try {
                const lessonId = parseInt(req.params.lessonid, 10);
                if (!/^[0-9]+$/.test(req.params.lessonid) || !Number.isSafeInteger(lessonId) || lessonId < 1) {
                    return res.status(400).send({ error: 'Provide a valid lesson ID.' });
                }

                const lesson = await db.collection('lesson').findOne({ id: lessonId });
                if (!lesson) {
                    return res.status(404).send({ error: 'Lesson not found.' });
                }

                const orders = await db.collection('order').find({ lessonIDs: lessonId }).toArray();
                let enrolment = 0;

                // Get one order, count the number of times the lesson ID appears in the order's lessonIDs array, and add that to the enrolment count.
                // then repeat with another order until all orders have been processed.
                for (let i = 0; i < orders.length; i++) {
                    const lessonIDs = orders[i].lessonIDs;
                    for (let j = 0; j < lessonIDs.length; j++) {
                        if (lessonIDs[j] === lessonId) {
                            enrolment++;
                        }
                    }
                }

                res.send({ enrolment: enrolment });
            } catch (error) {
                next(error);
            }
        });

        app.put('/lessons/:id', async (req, res, next) => {
            const id = Number(req.params.id);
            if (!/^[0-9]+$/.test(req.params.id) || !Number.isSafeInteger(id) || id < 1) {
                res.status(400).json({ error: 'Provide a valid lesson ID.' });
                return;
            }
    
            // topic, space i use subject, spaces

            const changes = req.body || {};
            if (typeof changes.spaces === 'number' && changes.spaces < 0) {
                res.status(400).json({ error: 'Lesson spaces cannot be less than 0.' });
                return;
            }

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
                        return Number.isSafeInteger(value);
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
                next(error);
            }
        });

        app.use(function(req, res) {
            res.status(404).send('File not found!');
        });


        // All errors are passed to this error handler
        app.use((error, req, res, next) => {
            if (res.headersSent) {
                return next(error);
            }

            console.error(error.message);
            res.status(error.status || 500).send({ error: 'Server error' });
        });

        app.listen(port, async function(error) {
            if (error) {
                console.error('Could not start Express:', error.message);
                process.exitCode = 1;
                await client.close();
                return;
            }

            console.log('CST3144 backend listening on port ' + port);
        });
    } catch (error) {
        console.error('Server / DB error, startup failed:', error.message);
    }
}

startServer();
