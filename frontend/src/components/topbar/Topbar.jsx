import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./topbar.css";
import { injectModels } from "../../Redux/injectModel";

const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
const API_ORIGIN = API_BASE_URL.replace(/\/api$/i, "");
const FALLBACK_AVATAR = "/assets/Zenticle-logo.png";

function toSafeAvatarUrl(value) {
  if (!value) return FALLBACK_AVATAR;
  const raw = String(value).trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^file:\/\//i.test(raw) || /^[a-zA-Z]:\\/.test(raw)) {
    const filename = raw.split(/[/\\]/).pop();
    return API_ORIGIN ? `${API_ORIGIN}/images/profiles/${filename}` : FALLBACK_AVATAR;
  }
  const clean = raw.replace(/^\/+/, "");
  if (clean.startsWith("images/")) {
    return API_ORIGIN ? `${API_ORIGIN}/${clean}` : FALLBACK_AVATAR;
  }
  return API_ORIGIN ? `${API_ORIGIN}/images/profiles/${clean}` : FALLBACK_AVATAR;
}

function Topbar(props) {
  const navigate = useNavigate();
  const { user, getUser } = props.auth;
  const isAuthenticated = !!user;

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (token && getUser) {
      getUser();
    }
  }, [getUser]);

  const handleLogout = () => {
    props.auth.logout();
    navigate("/login");
  };

  return (
    <div className="top">
      <div className="topLeft">
        <i className="topIcon fab fa-facebook-square"></i>
        <i className="topIcon fab fa-instagram-square"></i>
        <i className="topIcon fab fa-pinterest-square"></i>
        <i className="topIcon fab fa-twitter-square"></i>
        <Link to="/" className="zenticle-logo-link">
          <img src="/assets/Zenticle-logo.png" alt="logo" className="zenticle-logo" />
        </Link>
      </div>

      <div className="topCenter">
        <ul className="topList">
          <li className="topListItem">
            <Link className="link" to="/">HOME</Link>
          </li>
          <li className="topListItem">
            <Link className="link" to="/about">ABOUT</Link>
          </li>
          {isAuthenticated && (
            <>
              <li className="topListItem">
                <Link className="link" to="/write">WRITE</Link>
              </li>
              <li className="topListItem" onClick={handleLogout}>
                LOGOUT
              </li>
            </>
          )}
        </ul>
      </div>

      <div className="topRight">
        {isAuthenticated ? (
          <Link className="link profileLink" to="/settings">
            <span className="welcomeText">
              Welcome <strong>{user.username}</strong>
            </span>
            <img
              className="topImg"
              src={toSafeAvatarUrl(user?.profilePic)}
              alt="profile"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = FALLBACK_AVATAR;
              }}
            />
          </Link>
        ) : (
          <ul className="topList">
            <li className="topListItem auth-links">
              <Link className="link" to="/login">LOGIN</Link>
              <span className="divider">/ </span>
              <Link className="link" to="/register">REGISTER</Link>
            </li>
          </ul>
        )}
        <i className="topSearchIcon fas fa-search"></i>
      </div>
    </div>
  );
}

export default injectModels(["auth"])(Topbar);