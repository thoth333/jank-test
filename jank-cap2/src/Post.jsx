import { memo, useState } from 'react';

const RATIOS = ['1 / 1', '4 / 3', '16 / 9']; // photo i is generated with RATIOS[i % 3]

const compact = new Intl.NumberFormat('ja-JP', { notation: 'compact', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

const ICONS = {
  reply: 'M4 5h16v11H9l-5 4z',
  repost: 'M7 7h11v5M18 7l-3-3M18 7l-3 3M17 17H6v-5M6 17l3-3M6 17l3 3',
  like: 'M12 20s-8-5-8-11a4 4 0 018-2 4 4 0 018 2c0 6-8 11-8 11z',
  views: 'M5 20V10M12 20V4M19 20v-7',
  share: 'M12 15V4M8 8l4-4 4 4M5 14v6h14v-6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
};

// The nested wrappers mirror what UI component libraries render around icons, buttons and avatars.
const Icon = ({ name }) => (
  <span className="icon">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>
  </span>
);

const Avatar = ({ src, small }) => (
  <div className={small ? 'avatar small' : 'avatar'}>
    <div className="avatar-clip"><img src={src} alt="" decoding="async" /></div>
    <span className="avatar-ring" />
  </div>
);

function RichText({ text }) {
  return (
    <div className="text">
      {text.split(/(https?:\/\/\S+|[#@][^\s#@]+)/g).map((part, i) =>
        i % 2 ? <a key={i}>{part}</a> : part)}
    </div>
  );
}

function Action({ icon, count, active, onClick, label }) {
  return (
    <button className={active ? 'action on' : 'action'} onClick={onClick} aria-label={label}>
      <span className="hit"><span className="ripple" /><Icon name={icon} /></span>
      {count != null && <span className="count"><span>{compact.format(count)}</span></span>}
    </button>
  );
}

export default memo(function Post({ post, liked, onLike }) {
  const [reposted, setReposted] = useState(false);
  return (
    <article className="post">
      {post.repostedBy && (
        <div className="context"><Icon name="repost" /><span>{post.repostedBy}さんがリポスト</span></div>
      )}
      <div className="body">
        <div className="side"><Avatar src={post.avatar} /></div>
        <div className="main">
          <header>
            <div className="author"><a className="name"><b><span>{post.name}</span></b></a>
              {post.verified && <span className="badge-wrap"><i className="badge">✓</i></span>}
            </div>
            <div className="meta">
              <span className="handle"><span>@{post.handle}</span></span>
              <span className="dot">·</span>
              <a><time>{date.format(post.createdAt)}</time></a>
            </div>
            <Action icon="more" label="その他" />
          </header>
          <RichText text={post.text} />
          {post.images.length > 0 && (
            <div className={`media n${post.images.length}`}
              style={{ aspectRatio: post.images.length === 1 ? RATIOS[post.images[0] % 3] : '16 / 9' }}>
              {post.images.map((n) => (
                <a key={n} className="photo">
                  <div className="photo-frame"><img src={`img/p${n}.jpg`} alt="" decoding="async" /></div>
                </a>
              ))}
            </div>
          )}
          {post.quote && (
            <div className="quote">
              <header>
                <Avatar src={post.quote.avatar} small />
                <b>{post.quote.name}</b>
                <span>@{post.quote.handle}</span>
              </header>
              <RichText text={post.quote.text} />
            </div>
          )}
          <footer>
            <Action icon="reply" count={post.replies} label="返信" />
            <Action icon="repost" count={post.reposts + reposted} active={reposted}
              onClick={() => setReposted(!reposted)} label="リポスト" />
            <Action icon="like" count={post.likes + liked} active={liked} onClick={() => onLike(post.id)} label="いいね" />
            <Action icon="views" count={post.views} label="表示回数" />
            <Action icon="share" label="共有" />
          </footer>
        </div>
      </div>
    </article>
  );
});
