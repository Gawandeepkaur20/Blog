const express = require("express");
const mongoose = require("mongoose");
require("dotenv").config();
const cors = require("cors");
const multer = require("multer");
const jwt = require("jsonwebtoken");
const cloudinary = require("cloudinary").v2;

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
  "http://localhost:3000",
];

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

app.options(/.*/, cors());

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get("/", (req, res) => {
  res.status(200).json({ ok: true, service: "zenticle-api" });
});

// Strict JWT middleware (for protected routes like /api/upload/blog)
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
    return next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token.",
    });
  }
};

// Optional JWT middleware (allows /register uploads without a token,
// while still validating a token if sent from /settings)
const optionalToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    req.user = null;
    return next();
  }

  const token = authHeader.split(" ")[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    return next();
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

// Cloudinary config (supports both CLOUDINARY_NAME and CLOUDINARY_CLOUD_NAME)
const cloudName = (
  process.env.CLOUDINARY_NAME ||
  process.env.CLOUDINARY_CLOUD_NAME ||
  ""
).trim();
const cloudKey = (
  process.env.CLOUDINARY_KEY ||
  process.env.CLOUDINARY_API_KEY ||
  ""
).trim();
const cloudSecret = (
  process.env.CLOUDINARY_SECRET ||
  process.env.CLOUDINARY_API_SECRET ||
  ""
).trim();

cloudinary.config({
  cloud_name: cloudName,
  api_key: cloudKey,
  api_secret: cloudSecret,
});

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const imageFileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    return cb(null, true);
  }
  return cb(new Error("Only JPEG, PNG, WebP, and GIF images are allowed"));
};

const createMemoryUploader = (maxBytes) =>
  multer({
    storage: multer.memoryStorage(),
    fileFilter: imageFileFilter,
    limits: { fileSize: maxBytes },
  });

const uploadBlogMemory = createMemoryUploader(10 * 1024 * 1024); // 10 MB
const uploadProfileMemory = createMemoryUploader(5 * 1024 * 1024); // 5 MB

const uploadBufferToCloudinary = (buffer, folder) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (err, result) => {
        if (err || !result) {
          return reject(err || new Error("Cloudinary upload failed"));
        }
        return resolve(result);
      }
    );
    stream.end(buffer);
  });

const handleMemoryUpload = (uploader, folder, requireAuth) => (req, res) => {
  const authMiddleware = requireAuth ? verifyToken : optionalToken;

  authMiddleware(req, res, () => {
    uploader.single("file")(req, res, async (err) => {
      if (err) {
        console.error("Upload middleware error:", err);
        return res.status(400).json({
          success: false,
          message: err.message || "Invalid file upload",
          code: err.code || "UPLOAD_ERROR",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "No file uploaded",
        });
      }

      if (!cloudName || !cloudKey || !cloudSecret) {
        return res.status(500).json({
          success: false,
          message: "Cloudinary environment variables are not configured on the server.",
        });
      }

      try {
        const result = await uploadBufferToCloudinary(req.file.buffer, folder);
        return res.status(200).json({
          success: true,
          message: "Image uploaded successfully",
          url: result.secure_url,
          secure_url: result.secure_url,
          publicId: result.public_id,
          uploadedBy: req.user?.id || req.user?._id || null,
        });
      } catch (uploadErr) {
        console.error("Cloudinary stream error:", uploadErr);
        const status =
          uploadErr?.http_code === 401 || uploadErr?.http_code === 403 ? 403 : 500;
        return res.status(status).json({
          success: false,
          message: uploadErr?.message || "Cloudinary upload failed",
          code: "UPLOAD_ERROR",
        });
      }
    });
  });
};

// Upload endpoints
app.post("/api/upload/blog", handleMemoryUpload(uploadBlogMemory, "zenticle/blogs", true));
app.post("/api/upload/profile", handleMemoryUpload(uploadProfileMemory, "zenticle/profiles", false));

// Centralized error handler
app.use((err, req, res, next) => {
  console.error("Unhandled server error:", err);
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ success: false, message: err.message });
  }
  if (err) {
    const status = err.status || err.statusCode || 500;
    return res.status(status).json({
      success: false,
      message: err.message || "Internal server error",
    });
  }
  return next();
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