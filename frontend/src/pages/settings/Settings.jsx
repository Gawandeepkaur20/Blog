import "./settings.css";
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { injectModels } from "../../Redux/injectModel";
import axios from "axios";
import { toast } from "react-toastify";

const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
const API_ORIGIN = API_BASE_URL.replace(/\/api$/i, "");
const FALLBACK_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 24 24" fill="#b9b2a8"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>`
  );

const isLocalDiskPath = (value = "") =>
  /^file:\/\//i.test(String(value).trim()) || /^[a-zA-Z]:\\/.test(String(value).trim());

function toSafeAvatarUrl(value) {
  if (!value) return FALLBACK_AVATAR;
  const raw = String(value).trim();
  if (/^https?:\/\//i.test(raw) || raw.startsWith("data:image/")) return raw;

  const base = API_ORIGIN || API_BASE_URL;
  if (!base) return FALLBACK_AVATAR;

  if (isLocalDiskPath(raw)) {
    const filename = raw.split(/[/\\]/).pop();
    return filename ? `${base}/images/profiles/${filename}` : FALLBACK_AVATAR;
  }

  const clean = raw.replace(/^\/+/, "");
  if (clean.startsWith("images/")) {
    return `${base}/${clean}`;
  }
  return `${base}/images/profiles/${clean}`;
}

function Settings(props) {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [bio, setBio] = useState("");
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [imgError, setImgError] = useState(false);

  const { user, getUser } = props.auth;

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (token && !user && getUser) {
      getUser();
    } else if (user) {
      setUsername(user.username || "");
      setEmail(user.email || "");
      setBio(user.bio || "");
      setImgError(false);
    }
  }, [user, getUser]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setImgError(false);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const handleDelete = async (e) => {
    e.preventDefault();
    if (!window.confirm("Are you sure you want to delete your account?")) return;
    if (!user?._id) return;

    const response = await props.auth.deleteUser(user._id);
    if (response && response.success !== false) {
      localStorage.removeItem("access_token");
      localStorage.removeItem("isAuthenticated");
      toast.success("Account deleted successfully!");
      navigate("/register");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user?._id) {
      toast.error("You must be logged in to update your account.");
      navigate("/login");
      return;
    }

    setLoading(true);
    try {
      const updatedUser = { username: username.trim(), email: email.trim(), bio };
      if (password.trim()) {
        updatedUser.password = password;
      }

      if (file) {
        if (!file.type.startsWith("image/")) {
          toast.error("Please select an image file.");
          setLoading(false);
          return;
        }
        if (file.size > 5 * 1024 * 1024) {
          toast.error("Image must be 5 MB or smaller.");
          setLoading(false);
          return;
        }

        const formData = new FormData();
        formData.append("file", file);
        const token = localStorage.getItem("access_token");

        const res = await axios.post(`${API_BASE_URL}/upload/profile`, formData, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });

        const rawCandidate =
          res.data?.url ||
          res.data?.secure_url ||
          res.data?.fileUrl ||
          res.data?.data?.url ||
          res.data?.filename ||
          res.data?.filePath ||
          "";

        const candidate = isLocalDiskPath(rawCandidate)
          ? rawCandidate.split(/[/\\]/).pop()
          : rawCandidate;

        if (candidate) {
          updatedUser.profilePic = candidate;
        } else {
          toast.warning("Image uploaded, but no valid URL was returned.");
        }
      }

      const response = await props.auth.update(user._id, updatedUser);
      if (response && response.success !== false) {
        if (getUser) await getUser();
        setFile(null);
        setImgError(false);
        toast.success("Profile updated!");
        navigate("/");
      } else {
        toast.error(response?.message || "Profile update failed.");
      }
    } catch (error) {
      console.error("Update error:", error);
      toast.error(error?.response?.data?.message || "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const avatarSrc = imgError
    ? FALLBACK_AVATAR
    : previewUrl || toSafeAvatarUrl(user?.profilePic);

  return (
    <div className="settings">
      <div className="settingsWrapper">
        <div className="settingsTitle">
          <span className="settingsTitleUpdate">Update Account</span>
          <div>
            <span className="settingsTitleDelete" onClick={handleDelete}>
              Delete Account
            </span>
            {user && (
              <Link
                className="link-profile"
                to={`/user/${user.username}`}
                style={{ marginLeft: "24px" }}
              >
                My Profile
              </Link>
            )}
          </div>
        </div>

        <form className="settingsForm" onSubmit={handleSubmit}>
          <label className="profile-label">Profile Picture</label>
          <div className="settingsPP">
            <img
              src={avatarSrc}
              alt="profile"
              onError={() => setImgError(true)}
            />
            <label htmlFor="fileInput" className="uploadProfileBtn">
              Choose Profile Image
            </label>
            <input
              id="fileInput"
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              className="settingsPPInput"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          <label className="username-label">Username</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            type="text"
            placeholder="Enter Username"
            name="username"
            required
          />

          <label className="email-label">Email</label>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            placeholder="Enter Email"
            name="email"
            required
          />

          <label className="password-label">Password</label>
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            placeholder="Leave blank to keep current password"
            name="password"
          />

          <label className="bio-label">Bio</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Write something about yourself..."
            rows="4"
            style={{ resize: "vertical" }}
          />

          <button className="settingsSubmitButton" type="submit" disabled={loading}>
            {loading ? "Updating..." : "Update"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default injectModels(["auth"])(Settings);