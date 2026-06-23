import express from "express";
import bodyParser from "body-parser";
import pg from "pg";
import bcrypt from "bcrypt";
import session from "express-session";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const port = 3000;
const saltRounds = 10;

const db = new pg.Client({
  user: "postgres",
  host: "localhost",
  database: "taskdb",
  password: "12345",
  port: 5432
});

db.connect();

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

app.use(
  session({
    secret: "mysecret123",
    resave: false,
    saveUninitialized: false
  })
);

app.set("view engine", "ejs");

function checkAuth(req, res, next) {
  if (req.session.userId) {
    next();
  } else {
    res.redirect("/login");
  }
}

app.get("/", (req, res) => {
  res.render("home");
});

app.get("/register", (req, res) => {
  res.render("register");
});

app.post("/register", async (req, res) => {
  const hash = await bcrypt.hash(req.body.password, saltRounds);

  try {
    await db.query(
      "INSERT INTO users(email,password) VALUES($1,$2)",
      [req.body.email, hash]
    );

    res.redirect("/login");
  } catch {
    res.redirect("/register");
  }
});

app.get("/login", (req, res) => {
  res.render("login");
});

app.post("/login", async (req, res) => {

  const result = await db.query(
    "SELECT * FROM users WHERE email=$1",
    [req.body.email]
  );

  if (result.rows.length > 0) {

    const user = result.rows[0];

    const valid = await bcrypt.compare(
      req.body.password,
      user.password
    );

    if (valid) {
      req.session.userId = user.id;
      res.redirect("/tasks");
    } else {
      res.redirect("/login");
    }

  } else {
    res.redirect("/login");
  }

});

app.get("/tasks", checkAuth, async (req, res) => {

  const search = req.query.search || "";

  const result = await db.query(
    "SELECT * FROM tasks WHERE user_id=$1 AND title ILIKE $2",
    [req.session.userId, `%${search}%`]
  );

  res.render("tasks", {
    tasks: result.rows,
    search
  });

});

app.get("/add", checkAuth, (req, res) => {
  res.render("add");
});

app.post("/add", checkAuth, async (req, res) => {

  await db.query(
    "INSERT INTO tasks(title,priority,user_id) VALUES($1,$2,$3)",
    [
      req.body.title,
      req.body.priority,
      req.session.userId
    ]
  );

  res.redirect("/tasks");

});

app.get("/edit/:id", checkAuth, async (req, res) => {

  const result = await db.query(
    "SELECT * FROM tasks WHERE id=$1",
    [req.params.id]
  );

  res.render("edit", {
    task: result.rows[0]
  });

});

app.post("/edit/:id", checkAuth, async (req, res) => {

  await db.query(
    "UPDATE tasks SET title=$1, priority=$2 WHERE id=$3",
    [
      req.body.title,
      req.body.priority,
      req.params.id
    ]
  );

  res.redirect("/tasks");

});

app.get("/complete/:id", checkAuth, async (req, res) => {

  await db.query(
    "UPDATE tasks SET status='Completed' WHERE id=$1",
    [req.params.id]
  );

  res.redirect("/tasks");

});

app.get("/delete/:id", checkAuth, async (req, res) => {

  await db.query(
    "DELETE FROM tasks WHERE id=$1",
    [req.params.id]
  );

  res.redirect("/tasks");

});

app.get("/logout", (req, res) => {

  req.session.destroy(() => {
    res.redirect("/");
  });

});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});