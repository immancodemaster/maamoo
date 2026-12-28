import { useEffect, useState, useSyncExternalStore } from 'react';
import { UploadCloud } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import { saveVideo, saveViewer, watchViewer } from '../lib/movies.js';
import { removeVideo, startUpload, uploadOf, watchUploads } from '../lib/movieUpload.js';
import { useMaamoo } from '../ui/kit.jsx';

export function uploadFor(coupleId, movieId, me, file) {
  return startUpload(coupleId, movieId, file, {
    // away: true, because uploading isn't watching
    onPct: (pct) => { if (pct % 5 === 0) saveViewer(coupleId, movieId, me, { uploadPct: pct, away: true }).catch(() => {}); },
    onDone: async (video) => { if (!await saveVideo(coupleId, movieId, video)) await removeVideo(coupleId, movieId); }
  });
}

// Upload progress for the one who planned it; a waiting line for the other.
export function UploadBox({ movie }) {
  const { couple, me, toast } = useMaamoo();
  const mine = movie.createdBy === me;
  const job = useSyncExternalStore(watchUploads, () => uploadOf(movie.id));
  const [theirs, setTheirs] = useState(null);
  useEffect(() => (mine ? undefined : watchViewer(couple.id, movie.id, movie.createdBy, setTheirs)), [mine, couple.id, movie.id, movie.createdBy]);

  if (!mine) return <p className="small">{nameOf(couple, movie.createdBy)} video upload pannanum{theirs?.uploadPct ? ` · ${theirs.uploadPct}%` : '…'}</p>;
  if (job && !job.error) {
    return (
      <div className="movie-upload" role="status">
        <span className="small">Upload aaguthu · {job.pct}% · screen on la irukum, app ah close pannadheenga</span>
        <progress max={100} value={job.pct} aria-label="Upload" />
      </div>
    );
  }
  const pick = (e) => {
    const file = e.target.files?.[0];
    if (file) uploadFor(couple.id, movie.id, me, file).catch((err) => toast(err.message, 'error'));
  };
  return (
    <label className="movie-upload">
      <span className="row tight small"><UploadCloud size={18} /> <b>{job?.error || 'Upload mudiyala. Video va thirumba choose pannunga.'}</b></span>
      <input type="file" accept="video/*" aria-label="Video choose pannunga" onChange={pick} />
    </label>
  );
}
