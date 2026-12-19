const express = require("express");
const app = express.Router();
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/user.model");
const Post = require("../models/post.model");
const authentication = require("../middlewares/authentication");

const isLocalPath = (val = "") =>
  /^file:\/\//i.test(String(val).trim()) || /^[a-zA-Z]:\\/.test(String(val).trim());

// SIGNUP
app.post("/signup", async (req, res) => {
  const { email, password, username, profilePic } = req.body;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*?&]{8,}$/;

  if (!username || !email || !password) {
    return res.status(400).send({ msg: "All fields are required." });
  }

  if (!emailRegex.test(email)) {
    return res.status(400).send({ msg: "Invalid email format." });
  }

  if (!passwordRegex.test(password)) {
    return res.status(400).send({
      msg: "Password must be at least 8 characters and include one letter and one number.",
    });
  }

  try {
    const existUser = await User.findOne({ email });
    if (existUser) {
      return res.status(409).send({ msg: "User Already Exists" });
    }

    const hash = await bcrypt.hash(password, 5);
    const safeProfilePic = profilePic && !isLocalPath(profilePic) ? profilePic.trim() : "";

    const user = new User({
      email: email.trim(),
      password: hash,
      username: username.trim(),
      profilePic: safeProfilePic,
    });

    await user.save();
    const { password: _, ...safeUser } = user.toObject();
    return res.status(201).json({ success: true, user: safeUser });
  } catch (err) {
    console.error("Signup error:", err);
    return res.status(500).send({ msg: "Something went wrong." });
  }
});

// LOGIN
app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ success: false, msg: "User Not Found" });
    }

    const result = await bcrypt.compare(password, user.password);
    if (!result) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    const token = jwt.sign(
      {
        userId: user._id,
        user_: {
          id: user._id,
          username: user.username,
          email: user.email,
          profilePic: user.profilePic,
        },
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    const { password: _, ...others } = user.toObject();
    return res.status(200).json({ success: true, token, user: others });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ success: false, message: "Something went wrong" });
  }
});

// UPDATE (single handler; preserves password when omitted and blocks file:// paths)
app.put("/update/:id", authentication, async (req, res) => {
  const userId = req.params.id;
  const { username, email, password, bio, profilePic } = req.body;

  if (req.userId !== userId) {
    return res.status(403).json({ success: false, message: "Unauthorized" });
  }

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (username) user.username = username.trim();
    if (email) user.email = email.trim();
    if (typeof bio === "string") user.bio = bio;

    if (profilePic && !isLocalPath(profilePic)) {
      user.profilePic = profilePic.trim();
    }

    if (password && password.trim().length > 0) {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }

    const updatedUser = await user.save();
    const { password: _, ...safeUser } = updatedUser.toObject();

    return res.status(200).json({
      success: true,
      status: 200,
      user: safeUser,
      updatedUser: safeUser,
    });
  } catch (err) {
    console.error("Error updating user:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

// GET current authenticated user
app.get("/", authentication, async (req, res) => {
  try {
    const loggedInUserId = req.userId;
    if (!loggedInUserId) {
      return res.status(404).json({ success: false, message: "Id not found" });
    }

    const users = await User.findById(loggedInUserId);
    if (!users) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const { password: _, ...user } = users.toObject();
    return res.status(200).json({ success: true, user, msg: "successfully get user" });
  } catch (err) {
    console.error("Error fetching user:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

// FOLLOW
app.post("/:id/follow", authentication, async (req, res) => {
  try {
    const userToFollow = await User.findById(req.params.id);
    const currentUser = await User.findById(req.userId);

    if (!userToFollow || !currentUser) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!userToFollow.followers.includes(req.userId)) {
      userToFollow.followers.push(req.userId);
      currentUser.following.push(userToFollow._id);
      await userToFollow.save();
      await currentUser.save();
      return res.status(200).json({ success: true, message: "Followed successfully" });
    }

    return res.status(400).json({ message: "Already following" });
  } catch (err) {
    return res.status(500).json({ message: "Error following user", error: err.message });
  }
});

// UNFOLLOW
app.post("/:id/unfollow", authentication, async (req, res) => {
  try {
    const userToUnfollow = await User.findById(req.params.id);
    const currentUser = await User.findById(req.userId);

    if (!userToUnfollow || !currentUser) {
      return res.status(404).json({ message: "User not found" });
    }

    userToUnfollow.followers = userToUnfollow.followers.filter(
      (id) => id.toString() !== req.userId
    );
    currentUser.following = currentUser.following.filter(
      (id) => id.toString() !== req.params.id
    );

    await userToUnfollow.save();
    await currentUser.save();

    return res.status(200).json({ success: true, message: "Unfollowed successfully" });
  } catch (err) {
    return res.status(500).json({ message: "Error unfollowing user", error: err.message });
  }
});

// FOLLOWERS COUNT
app.get("/:username/followers-count", async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username });
    if (!user) return res.status(404).json({ error: "User not found" });

    return res.json({
      followers: user.followers.length,
      following: user.following.length,
    });
  } catch (err) {
    return res.status(500).json({ error: "Error fetching counts" });
  }
});

// GET user profile by username + user's posts
app.get("/profile/:username", async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const posts = await Post.find({ username: req.params.username });

    return res.status(200).json({
      profile: {
        _id: user._id,
        username: user.username,
        bio: user.bio,
        profilePic: user.profilePic,
        followers: user.followers,
        following: user.following,
      },
      posts,
    });
  } catch (error) {
    console.error("Error fetching user profile:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

// GET followers by username
app.get("/:username/followers", async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username });
    if (!user) return res.status(404).json({ error: "User not found" });

    const followers = await User.find({ _id: { $in: user.followers } }).select(
      "username profilePic _id"
    );
    return res.json({ followers });
  } catch (err) {
    console.error("Error fetching followers:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

// GET following by username
app.get("/:username/following", async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username });
    if (!user) return res.status(404).json({ error: "User not found" });

    const following = await User.find({ _id: { $in: user.following } }).select(
      "username profilePic _id"
    );
    return res.json({ following });
  } catch (err) {
    console.error("Error fetching following:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

// DELETE account
app.delete("/delete/:id", authentication, async (req, res) => {
  if (req.userId !== req.params.id) {
    return res.status(401).json({ msg: "You can delete only your account!", success: false });
  }

  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ msg: "User not found!", success: false });
    }

    await Post.deleteMany({ username: user.username });
    await User.findByIdAndDelete(req.params.id);
    return res.status(200).json({ msg: "User has been deleted...", success: true });
  } catch (err) {
    console.error("Error in deleting user account:", err);
    return res.status(500).json({ msg: "Server error", success: false });
  }
});

module.exports = app;