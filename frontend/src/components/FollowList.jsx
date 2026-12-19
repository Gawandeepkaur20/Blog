import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import axios from "axios";
import "./FollowList.css";

const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
const API_ORIGIN = API_BASE_URL.replace(/\/api$/i, "");
const FALLBACK_AVATAR = "/default-profile.png";

const toSafeAvatarUrl = (value) => {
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
};

function FollowList() {
  const { username } = useParams();
  const navigate = useNavigate();
  const [selectedTab, setSelectedTab] = useState("followers");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFollows = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`${API_BASE_URL}/user/${username}/${selectedTab}`);
        setUsers(res.data[selectedTab] || []);
      } catch (err) {
        console.error(`Error fetching ${selectedTab}:`, err);
        setUsers([]);
      } finally {
        setLoading(false);
      }
    };
    fetchFollows();
  }, [username, selectedTab]);

  return (
    <div className="follow-list-container">
      <div className="follow-header">
        <button onClick={() => navigate(-1)} className="back-btn">&#8592;</button>
        <span className="header-username">{username}</span>
      </div>

      <div className="tab-toggle">
        <span
          className={selectedTab === "followers" ? "tab active" : "tab"}
          onClick={() => setSelectedTab("followers")}
        >
          Followers
        </span>
        <span
          className={selectedTab === "following" ? "tab active" : "tab"}
          onClick={() => setSelectedTab("following")}
        >
          Following
        </span>
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : users.length === 0 ? (
        <p>No {selectedTab} found.</p>
      ) : (
        <ul className="follow-user-list">
          {users.map((user) => (
            <li key={user._id} className="follow-user-item">
              <div className="user-info">
                <Link to={`/user/${user.username}`} className="follow-user-link">
                  <img
                    src={toSafeAvatarUrl(user.profilePic)}
                    alt="profile"
                    className="follow-user-avatar"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_AVATAR;
                    }}
                  />
                  <div className="user-text">
                    <span className="username">{user.username}</span>
                  </div>
                </Link>
              </div>
              <button className="follow-button">Following</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default FollowList;