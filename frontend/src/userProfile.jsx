import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { fetchUserProfile } from "./Redux/slices/userSlice";
import { format } from "timeago.js";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import "./userProfile.css";

const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
const API_ORIGIN = API_BASE_URL.replace(/\/api$/i, "");
const FALLBACK_AVATAR = "/default-profile.png";
const FALLBACK_POST = "/blogimage.jpeg";

function resolveMediaUrl(value, folder, fallback) {
  if (!value) return fallback;
  const raw = String(value).trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^file:\/\//i.test(raw) || /^[a-zA-Z]:\\/.test(raw)) {
    const filename = raw.split(/[/\\]/).pop();
    return API_ORIGIN ? `${API_ORIGIN}/images/${folder}/${filename}` : fallback;
  }
  const clean = raw.replace(/^\/+/, "");
  if (clean.startsWith("images/")) {
    return API_ORIGIN ? `${API_ORIGIN}/${clean}` : fallback;
  }
  return API_ORIGIN ? `${API_ORIGIN}/images/${folder}/${clean}` : fallback;
}

function UserProfile() {
  const { username } = useParams();
  const dispatch = useDispatch();
  const { profile: user, posts, loading, error } = useSelector((state) => state.user);
  const [isFollowing, setIsFollowing] = useState(false);
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) return;
    try {
      const decoded = jwtDecode(token);
      const id = decoded._id || decoded.userId || decoded.user_?.id;
      if (id) setUserId(id);
    } catch (err) {
      console.error("Token decode failed:", err);
    }
  }, []);

  useEffect(() => {
    dispatch(fetchUserProfile(username));
  }, [username, dispatch]);

  useEffect(() => {
    if (user && userId) {
      setIsFollowing((user.followers || []).includes(userId));
    }
  }, [user, userId]);

  const handleFollowToggle = async () => {
    const token = localStorage.getItem("access_token");
    if (!token || !userId || !user?._id) return;

    const url = `${API_BASE_URL}/user/${user._id}/${isFollowing ? "unfollow" : "follow"}`;
    const res = await axios.post(url, {}, { headers: { Authorization: `Bearer ${token}` } });
    if (res.data?.success) {
      setIsFollowing((prev) => !prev);
      dispatch(fetchUserProfile(username));
    }
  };

  if (loading) return <div>Loading profile...</div>;
  if (error) return <div>Error: {error}</div>;
  if (!user) return <div>No user data.</div>;

  return (
    <div className="page-wrapper">
      <div className="user-profile-container">
        <div className="profile-header-row">
          <div className="profile-left">
            <img
              src={resolveMediaUrl(user?.profilePic, "profiles", FALLBACK_AVATAR)}
              alt="profile"
              className="profile-pic-large"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = FALLBACK_AVATAR;
              }}
            />
            <div className="username-row">
              <h2 className="username">{user.username}</h2>
              {user.pronouns && <span className="pronouns">{user.pronouns}</span>}
            </div>
            <p className="bio">{user.bio || "No bio yet."}</p>
          </div>

          <div className="profile-right">
            <div className="profile-stats">
              <div className="stat-item">
                <strong>{posts.length}</strong>
                <span>Posts</span>
              </div>
              <Link to={`/user/${user.username}/followers`} className="follow-link">
                <div className="stat-item">
                  <strong>{(user.followers || []).length}</strong>
                  <span>Followers</span>
                </div>
              </Link>
              <Link to={`/user/${user.username}/following`} className="follow-link">
                <div className="stat-item">
                  <strong>{(user.following || []).length}</strong>
                  <span>Following</span>
                </div>
              </Link>
            </div>

            {userId === user._id ? (
              <Link to="/settings">
                <button className="edit-profile-btn">Edit profile</button>
              </Link>
            ) : (
              <button className="follow-btnn" onClick={handleFollowToggle}>
                {isFollowing ? "Unfollow" : "Follow"}
              </button>
            )}
          </div>
        </div>

        <div className="user-posts-section">
          <h2>{user.username}&apos;s Posts</h2>
          {posts.length === 0 ? (
            <p>No posts yet.</p>
          ) : (
            <div className="posts-Grid">
              {posts.map((post) => (
                <div className="post-card" key={post._id}>
                  <img
                    className="postImg"
                    src={resolveMediaUrl(post.photo, "blog", FALLBACK_POST)}
                    alt="blog"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_POST;
                    }}
                  />
                  <div className="postinfo">
                    <h3 className="post-title">
                      <Link to={`/post/${post._id}`} className="post-titleLink">
                        {post.title}
                      </Link>
                    </h3>
                  </div>
                  <div className="post-meta">
                    <span className="post-Date">{format(post.createdAt)}</span>
                    <span>{post.likes?.length || 0} likes</span>
                    <span>{post.views || 0} views</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default UserProfile;