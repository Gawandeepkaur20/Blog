const express = require("express");
const app = express.Router();
const Post = require("../models/post.model");
const authentication = require("../middlewares/authentication");
const slugify = require("slugify");

const isLocalDiskPath = (val = "") =>
  /^file:\/\//i.test(String(val).trim()) || /^[a-zA-Z]:\\/.test(String(val).trim());

// GET /api/posts/search-suggestions?q=keyword
app.get("/search-suggestions", async (req, res) => {
  const query = req.query.q;
  if (!query) return res.status(400).json({ error: "Query is required" });

  try {
    const posts = await Post.find({
      $or: [
        { title: { $regex: query, $options: "i" } },
        { desc: { $regex: query, $options: "i" } },
        { tags: { $regex: query, $options: "i" } },
        { "comments.text": { $regex: query, $options: "i" } },
      ],
    }).select("_id title");

    res.json(posts);
  } catch (err) {
    console.error("Search error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// GET ALL THE POSTS
app.get("/all", async (req, res) => {
  const username = req.query.user;
  const catName = req.query.cat;
  try {
    let posts;
    if (username) {
      posts = await Post.find({ username });
    } else if (catName) {
      posts = await Post.find({ categories: { $in: [catName] } });
    } else {
      posts = await Post.find();
    }

    res.status(200).json(posts);
  } catch (err) {
    res.status(500).json(err);
  }
});

// GET ALL MY POSTS
app.get("/mypost/posts", authentication, async (req, res) => {
  try {
    const posts = await Post.find({ userId: req.userId });
    res.send({ success: true, msg: posts });
  } catch (err) {
    res.status(500).json({ success: false, error: "Something went wrong", details: err });
  }
});

// GET /api/post/post/:identifier (by ObjectId or slug)
app.get("/post/:identifier", async (req, res) => {
  const { identifier } = req.params;
  try {
    const isValidObjectId = /^[0-9a-fA-F]{24}$/.test(identifier);
    const post = isValidObjectId
      ? await Post.findById(identifier)
      : await Post.findOne({ slug: identifier });

    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    res.status(200).json(post);
  } catch (err) {
    console.error("Error fetching post:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// CREATE
app.post("/create", authentication, async (req, res) => {
  const { title, tags, desc, username, photo, ...rest } = req.body;

  if (!title || !desc || !username || !tags) {
    return res.status(400).json({ success: false, message: "Title and description are required" });
  }

  const slug = `${slugify(title, { lower: true, strict: true })}-${Date.now()}`;

  let imagePath = "";
  if (photo && !isLocalDiskPath(photo)) {
    const raw = String(photo).trim();
    if (/^https?:\/\//i.test(raw)) {
      imagePath = raw;
    } else if (raw.startsWith("/api/images/")) {
      imagePath = raw.replace(/^\/api/, "");
    } else if (raw.startsWith("/images/")) {
      imagePath = raw;
    } else {
      imagePath = `/images/blog/${raw.replace(/^\/+/, "")}`;
    }
  }

  const newPost = new Post({
    title,
    desc,
    tags,
    slug,
    username: req.user?.username || username,
    userId: req.userId,
    photo: imagePath,
    ...rest,
  });

  try {
    const savedPost = await newPost.save();
    res.status(200).json({
      success: true,
      message: "Post created successfully",
      data: savedPost,
    });
  } catch (err) {
    console.error("Error creating post:", err);
    res.status(500).json({
      success: false,
      message: "Error saving post",
      error: err.message,
    });
  }
});

// UPDATE POST
app.put("/update/:id", authentication, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, msg: "Post not found" });
    }

    if (req.body.title) post.title = req.body.title;
    if (req.body.desc) post.desc = req.body.desc;

    const updatedPost = await post.save();
    res.send({ success: true, message: "Updated Successfully", msg: updatedPost });
  } catch (err) {
    res.status(500).json({ success: false, msg: err.message });
  }
});

// DELETE
app.delete("/delete/:id", authentication, async (req, res) => {
  try {
    await Post.findByIdAndDelete(req.params.id);
    res.send({ success: true, status: 200, msg: "Deleted Successfully" });
  } catch (err) {
    res.status(500).json({ success: false, msg: err.message });
  }
});

// PUT /post/:id/react
app.put("/:id/react", async (req, res) => {
  const { userId, action } = req.body;
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).send("Post not found");

    post.likes = post.likes.filter((id) => id.toString() !== userId);
    post.dislikes = post.dislikes.filter((id) => id.toString() !== userId);

    if (action === "like") post.likes.push(userId);
    if (action === "dislike") post.dislikes.push(userId);

    const updatedPost = await post.save();
    return res.status(200).json(updatedPost);
  } catch (err) {
    res.status(500).json({ error: "Failed to update reactions" });
  }
});

// Add a comment
app.post("/:id/comment", async (req, res) => {
  const { userId, username, text } = req.body;
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });
    post.comments.push({ userId, username, text });
    await post.save();
    res.status(200).json({ message: "Comment added successfully" });
  } catch (err) {
    res.status(500).json(err);
  }
});

// Increment views
app.put("/:id/view", async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }
    post.views = (post.views || 0) + 1;
    await post.save();
    res.status(200).json({ message: "View count updated", views: post.views });
  } catch (err) {
    console.error("Error in /post/:id/view:", err.message);
    res.status(500).json({ message: "Internal server error", error: err.message });
  }
});

// GET THE POST (with populated likes, dislikes, and comments)
app.get("/:id", authentication, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id)
      .populate("likes", "username profilePic")
      .populate("dislikes", "username profilePic")
      .populate("comments.userId", "username profilePic");

    if (!post) {
      return res.status(404).json({ success: false, msg: "Post not found" });
    }

    res.send({ success: true, msg: post });
  } catch (err) {
    console.error("Error getting post:", err);
    res.status(500).json({ success: false, msg: err.message });
  }
});

module.exports = app;