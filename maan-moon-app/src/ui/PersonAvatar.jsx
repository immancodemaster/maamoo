import { Avatar } from './kit.jsx';

// Profile photo when there is one, first letter when not. ring: 'new' | 'seen' shows a story ring.
export default function PersonAvatar({ photo, name, tone = 'rose', size = 44, ring = '' }) {
  const ok = typeof photo === 'string' && photo.startsWith('data:image/');
  const face = ok ? <img className="avatar" src={photo} alt="" style={{ width: size, height: size, objectFit: 'cover' }} /> : <Avatar name={name} tone={tone} size={size} />;
  return ring ? <span className={`story-ring ${ring}`}>{face}</span> : face;
}
