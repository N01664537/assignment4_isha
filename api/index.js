const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const path = require('path');
const exphbs = require('express-handlebars');

const database = require('../config/database2');
const Movie = require('../model/movie');

const app = express();
const port = process.env.PORT || 8000;

// Connect to MongoDB
mongoose.connect(database.url, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
  .then(() => console.log("✅ Connected to MongoDB Atlas"))
  .catch(err => console.error("❌ MongoDB connection error:", err));

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Set Handlebars as view engine
app.engine('hbs', exphbs.engine({
  extname: '.hbs',
  defaultLayout: 'main',
  // Allow prototype access to avoid Handlebars errors with Mongoose docs
  runtimeOptions: {
    allowProtoPropertiesByDefault: true,
    allowProtoMethodsByDefault: true,
  }
}));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, '..', 'views'));

/**
 * ROUTES
 */

// Home redirect to movies list
app.get('/', (req, res) => {
  res.redirect('/movies');
});

// Show all movies with optional search
app.get('/movies', async (req, res) => {
  try {
    const { search } = req.query;
    let query = {};

    if (search) {
      query.Title = new RegExp(search, 'i');
    }

    const movies = await Movie.find(query).sort({ Movie_ID: 1 });
    res.render('movies', { movies, search });
  } catch (err) {
    res.status(500).send("Error retrieving movies: " + err.message);
  }
});

// Show form to add new movie
app.get('/movies/add', (req, res) => {
  res.render('addMovie');
});

// POST add new movie with duplicate Movie_ID check
app.post('/movies/add', async (req, res) => {
  try {
    // Check if Movie_ID already exists
    const existing = await Movie.findOne({ Movie_ID: req.body.Movie_ID });
    if (existing) {
      return res.render('addMovie', {
        error: `Movie_ID ${req.body.Movie_ID} already exists.`,
        movie: req.body,
      });
    }

    const movie = new Movie(req.body);
    await movie.save();
    res.redirect('/movies');
  } catch (err) {
    res.status(400).send("Failed to add movie: " + err.message);
  }
});

// Show one movie details by id or Movie_ID
app.get('/movies/:id', async (req, res) => {
  const id = req.params.id;
  let filter = {};

  if (mongoose.Types.ObjectId.isValid(id)) {
    filter._id = id;
  } else if (!isNaN(id)) {
    filter.Movie_ID = parseInt(id);
  } else {
    return res.status(400).send("Invalid ID format.");
  }

  try {
    const movie = await Movie.findOne(filter);
    if (!movie) return res.status(404).send("Movie not found.");
    res.render('movie', { movie });
  } catch (err) {
    res.status(500).send("Error retrieving movie: " + err.message);
  }
});

// Show form to edit movie by id or Movie_ID
app.get('/movies/edit/:id', async (req, res) => {
  const id = req.params.id;
  let filter = {};

  if (mongoose.Types.ObjectId.isValid(id)) {
    filter._id = id;
  } else if (!isNaN(id)) {
    filter.Movie_ID = parseInt(id);
  } else {
    return res.status(400).send("Invalid ID format.");
  }

  try {
    const movie = await Movie.findOne(filter);
    if (!movie) return res.status(404).send("Movie not found.");
    res.render('editMovie', { movie });
  } catch (err) {
    res.status(500).send("Error retrieving movie: " + err.message);
  }
});

// POST update movie with duplicate Movie_ID check
app.post('/movies/edit/:id', async (req, res) => {
  const id = req.params.id;
  const { Title, Released, Movie_ID } = req.body;
  let filter = {};

  if (mongoose.Types.ObjectId.isValid(id)) {
    filter._id = id;
  } else if (!isNaN(id)) {
    filter.Movie_ID = parseInt(id);
  } else {
    return res.status(400).send("Invalid ID format.");
  }

  try {
    // Check if another movie with same Movie_ID exists, excluding current movie
    const existing = await Movie.findOne({ Movie_ID: Movie_ID, _id: { $ne: filter._id } });
    if (existing) {
      const movie = { _id: filter._id, Title, Released, Movie_ID };
      return res.render('editMovie', {
        error: `Movie_ID ${Movie_ID} already exists.`,
        movie,
      });
    }

    const updated = await Movie.findOneAndUpdate(filter, { Title, Released, Movie_ID }, { new: true });
    if (!updated) return res.status(404).send("Movie not found.");
    res.redirect('/movies/' + updated._id);
  } catch (err) {
    res.status(400).send("Update failed: " + err.message);
  }
});

// POST delete movie by id or Movie_ID
app.post('/movies/delete/:id', async (req, res) => {
  const id = req.params.id;
  let filter = {};

  if (mongoose.Types.ObjectId.isValid(id)) {
    filter._id = id;
  } else if (!isNaN(id)) {
    filter.Movie_ID = parseInt(id);
  } else {
    return res.status(400).send("Invalid ID format.");
  }

  try {
    const result = await Movie.deleteOne(filter);
    if (result.deletedCount === 0) return res.status(404).send("Movie not found.");
    res.redirect('/movies');
  } catch (err) {
    res.status(500).send("Delete failed: " + err.message);
  }
});

// Start server
app.listen(port, () => {
  console.log(`🚀 Server running at http://localhost:${port}`);
});

module.exports = app;
