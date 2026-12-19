import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./register.css";
import { injectModels } from "../../Redux/injectModel";
import axios from "axios";
import { toast } from "react-toastify";

const Register = (props) => {
  const [fname, setFname] = useState("");
  const [lname, setLname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [profilePicPath, setProfilePicPath] = useState("");
  const [uploadingPic, setUploadingPic] = useState(false);

  const [errorFname, setErrorFname] = useState("");
  const [errorLname, setErrorLname] = useState("");
  const [errorEmail, setErrorEmail] = useState("");
  const [errorPassword, setErrorPassword] = useState("");

  const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const navigate = useNavigate();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const passwordRegex = /^(?=.*\d)(?=.*[!@#$%^&*])(?=.*[a-z])(?=.*[A-Z]).{8,}$/;

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const handleFileChange = async (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("image/")) {
      toast.error("Please select an image file.");
      return;
    }

    if (selectedFile.size > 2 * 1024 * 1024) {
      toast.error("Image must be 2 MB or smaller.");
      return;
    }

    setFile(selectedFile);
    setPreview(URL.createObjectURL(selectedFile));

    if (!API_BASE_URL) {
      toast.error("Missing REACT_APP_API_BASE_URL.");
      return;
    }

    setUploadingPic(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const token = localStorage.getItem("access_token");
      const res = await axios.post(`${API_BASE_URL}/upload/profile`, formData, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });

      const uploadedUrlOrPath =
        res.data?.url ||
        res.data?.secure_url ||
        res.data?.fileUrl ||
        res.data?.filePath ||
        "";
      setProfilePicPath(uploadedUrlOrPath);}catch (err) {
      console.error(err.response?.data || err.message);
      setProfilePicPath("");
      toast.error("Image upload failed. You can still register or retry.");
    } finally {
      setUploadingPic(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    let valid = true;

    setErrorFname("");
    setErrorLname("");
    setErrorEmail("");
    setErrorPassword("");

    if (!fname.trim()) {
      setErrorFname("First name is required.");
      valid = false;
    }

    if (!lname.trim()) {
      setErrorLname("Last name is required.");
      valid = false;
    }

    if (!email || !emailRegex.test(email)) {
      setErrorEmail("Please enter a valid email.");
      valid = false;
    }

    if (!password || !passwordRegex.test(password)) {
      setErrorPassword("Password must meet complexity requirements.");
      valid = false;
    }

    if (uploadingPic) {
      toast.info("Please wait for the profile picture upload to finish.");
      return;
    }

    if (!valid) return;

    try {
      const payload = {
        username: `${fname.trim()} ${lname.trim()}`,
        email: email.trim(),
        password,
        ...(profilePicPath ? { profilePic: profilePicPath } : {}),
      };

      const res = await props.auth.register(payload);

      if (res.success) {
        toast.success("Registered successfully! Redirecting...", {
          position: "top-left",
          autoClose: 3000,
          style: {
            marginTop: "50px",
            backgroundColor: "#B9B2A8",
            color: "#3b2f2f",
            fontFamily: "'Wix Madefor Display', serif",
          },
        });
        setTimeout(() => navigate("/login"), 2000);
      } else {
        toast.error(res.message || "Registration failed", {
          position: "top-right",
          autoClose: 3000,
          style: {
            marginTop: "50px",
            backgroundColor: "#B9B2A8",
            color: "#3b2f2f",
            fontFamily: "'Wix Madefor Display', serif",
          },
        });
      }
    } catch (error) {
      toast.error("Something went wrong. Try again.", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    }
  };

  return (
    <div className="register-page">
      <div className="left-section">
        <h1 className="zenticle-title">Zenticle</h1>
        <img src="/girl-removebg-preview.png" alt="Zenticle Girl" className="girl-image" />
        <div className="text-below-img">
          <h2>Where Calm Meets Curiosity</h2>
          <p>Discover and share ideas that truly resonate.</p>
        </div>
      </div>

      <div className="right-section">
        <h2>Register</h2>
        <p>Enter your details to get started</p>

        <form className="form" onSubmit={handleSubmit} noValidate>
          <input
            type="text"
            placeholder="First Name"
            value={fname}
            onChange={(e) => {
              setFname(e.target.value);
              setErrorFname("");
            }}
          />
          {errorFname && <p className="error">{errorFname}</p>}

          <input
            type="text"
            placeholder="Last Name"
            value={lname}
            onChange={(e) => {
              setLname(e.target.value);
              setErrorLname("");
            }}
          />
          {errorLname && <p className="error">{errorLname}</p>}

          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrorEmail("");
            }}
          />
          {errorEmail && <p className="error">{errorEmail}</p>}

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrorPassword("");
            }}
          />
          {errorPassword && <p className="error">{errorPassword}</p>}

          <div className="profile-upload-row">
            <input
              type="file"
              id="profilePicInput"
              accept="image/*"
              onChange={handleFileChange}
              hidden
            />
            {preview && (
              <img
                src={preview}
                alt={file?.name ? `Preview of ${file.name}` : "Profile Preview"}
                className="preview-img"
              />
            )}
            <label htmlFor="profilePicInput" className="upload-btn">
              {uploadingPic ? "Uploading..." : "Choose Profile Picture"}
            </label>
          </div>

          <label className="terms">
            <input type="checkbox" required /> I agree to the{" "}
            <Link className="link-term" to="/terms">
              terms and conditions
            </Link>
          </label>

          <button className="signup-btn" type="submit" disabled={uploadingPic}>
            {uploadingPic ? "Uploading photo..." : "Sign up"}
          </button>

          <p className="signin-link">
            Already have an account? <Link className="link-signin" to="/login">Sign in</Link>
          </p>

          <div className="socialicons">
            <a href="https://accounts.google.com/signup" target="_blank" rel="noreferrer">
              <img
                src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/google/google-original.svg"
                alt="Google"
                className="socialsvg google"
                title="Sign up with Google"
              />
            </a>
            <a href="https://facebook.com" target="_blank" rel="noreferrer">
              <img
                src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/facebook/facebook-original.svg"
                alt="Facebook"
                className="socialsvg facebook"
                title="Sign up with Facebook"
              />
            </a>
            <a href="https://twitter.com/i/flow/signup" target="_blank" rel="noreferrer">
              <img
                src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/twitter/twitter-original.svg"
                alt="Twitter"
                className="socialsvg twitter"
                title="Sign up with Twitter"
              />
            </a>
          </div>
        </form>
      </div>
    </div>
  );
};

export default injectModels(["auth"])(Register);