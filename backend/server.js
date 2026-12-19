const express = require("express");
const mongoose = require("mongoose");
require("dotenv").config();
const cors = require("cors");
const multer = require("multer");
const jwt = require("jsonwebtoken");
const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");

const newsletterRoutes = require("./router/newsletter.route");
const user = require("./router/user.router");
const category = require("./router/category.route");
const post = require("./router/post.routes");
const seoRoutes = require("./router/seo");
const blogRoutes = require("./router/blogroute");

const app = express();

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || process.env.MONGO_URL;
const JWT_SECRET = process.env.JWT_SECRET;

// CORS config
const allowedOrigins = [
  "https://zenticle.vercel.app",
  "http://localhost:3000"];
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.options("*", cors());

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// JWT authentication middleware
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Access denied. Missing or malformed Bearer token.",
    });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token.",
    });
  }
};

// API routes
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/user", user);
app.use("/api/category", category);
app.use("/api/post", post);
app.use("/api/seo", seoRoutes);
app.use("/api/blog", blogRoutes);

// Cloudinary config
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_KEY,
  api_secret: process.env.CLOUDINARY_SECRET,
});

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp"];

const imageFileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPEG, PNG, and WebP images are allowed"));
  }
};

const createCloudinaryStorage = (folder) =>
  new CloudinaryStorage({
    cloudinary,
    params: {
      folder,
      allowed_formats: ALLOWED_FORMATS,
    },
  });

const uploadBlogImage = multer({
  storage: createCloudinaryStorage("blogs"),
  fileFilter: imageFileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
});

const uploadProfileImage = multer({
  storage: createCloudinaryStorage("profiles"),
  fileFilter: imageFileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

// Protected upload endpoints
app.post(
  "/api/upload/blog",
  verifyToken,
  uploadBlogImage.single("file"),
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded" });
    }
    res.status(200).json({
      success: true,
      message: "Blog image uploaded successfully",
      url: req.file.path,
      publicId: req.file.filename,
      uploadedBy: req.user.id || req.user._id || null,
    });
  }
);

app.post(
  "/api/upload/profile",
  verifyToken,
  uploadProfileImage.single("file"),
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded" });
    }
    res.status(200).json({
      success: true,
      message: "Profile image uploaded successfully",
      url: req.file.path,
      publicId: req.file.filename,
      uploadedBy: req.user.id || req.user._id || null,
    });
  }
);

// Centralized error handler
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ success: false, message: err.message });
  }
  if (err) {
    return res.status(400).json({ success: false, message: err.message || "Request error" });
  }
  next();
});

if (!MONGO_URI) {
  console.error("❌ Missing MONGO_URI or MONGO_URL in environment variables");
  process.exit(1);
}

if (!JWT_SECRET) {
  console.error("❌ Missing JWT_SECRET in environment variables");
  process.exit(1);
}

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB connected");
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err);
    process.exit(1);
  });