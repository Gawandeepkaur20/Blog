import { Link } from "react-router-dom";
import "./post.css";
import { format } from "timeago.js";

export default function Post({
  _id,
  categories = [],
  title,
  photo,
  desc,
  username,
  createdAt,
  likes = 0,
  views = 0
})  

{



  console.log("Post props:", username, _id);
  const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;
  const API_ORIGIN = API_BASE_URL?.replace(/\/api\/?$/, "") || "";

  const resolveImageSrc = (value) => {
    if (!value || value === "/images/blog/" || value === "/api/images/blog/") {
      return "/blogimage.jpeg";
    }
    if (value.startsWith("http")) return value;
    if (value.startsWith("/api/images/")) {
      return `${API_ORIGIN}${value.replace(/^\/api/, "")}`;
    }
    if (value.startsWith("/images/")) return `${API_ORIGIN}${value}`;
    return `${API_ORIGIN}/images/blog/${value}`;
  };

  // Determine correct image source
  const imageSrc = resolveImageSrc(photo);

  return (
    <div className="post">
      <img
  className="postImg"
  src={imageSrc}
  alt="post"
  onError={(e) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = "/blogimage.jpeg";
  }}
/>

      <div className="postInfo">
        <div className="postCats">
          {categories.map((el) => (
            <span key={el} className="postCat">
              <Link className="link" to={`/posts?cat=${el}`}>
                {el}
              </Link>
            </span>
          ))}
        </div>

        <span className="postTitle">
          <Link to={`/post/${_id}`} className="link">
            {title || "Untitled"}
          </Link>
        </span>

        <hr />
         <div className="postMetaRow">
     <span className="postAuthor">By {username || "Unknown"}</span>
    
    <span className="postDate">🕒 {format(createdAt)}</span>
  </div>

        <p className="postDesc">
          {desc}
          <Link to={`/post/${_id}`} className="readMore"></Link>
        </p>

        <div className="post-info-bar">
          <span className="likes-count">👍 {likes}</span>
          <span className="views-count">{views} 👁️</span>
        </div>
      </div>
    </div>
  );
}
