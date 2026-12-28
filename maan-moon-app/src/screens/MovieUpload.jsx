import { useEffect, useState, useSyncExternalStore } from 'react';
import { UploadCloud } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import { saveVideo, saveViewer, watchViewer } from '../lib/movies.js';
import { removeVideo, startUpload, stopUpload, uploadLabel, uploadOf, watchUploads } from '../lib/movieUpload.js';
import { nativeUploads, pickNativeVideo, startNativeUpload } from '../lib/nativeUpload.js';
import { useMaamoo } from '../ui/kit.jsx';

export function uploadFor(coupleId, movieId, me, file) {
  if (file?.native) return startNativeUpload(coupleId, movieId, me, file);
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
  if (job && !job.error) return <UploadProgress movieId={movie.id} job={job} />;
  const pick = (file) => { if (file) uploadFor(couple.id, movie.id, me, file).catch((err) => toast(err.message, 'error')); };
  return (
    <div className="movie-upload">
      <span className="row tight small"><UploadCloud size={18} /> <b>{job?.error || 'Upload mudiyala. Video va thirumba choose pannunga.'}</b></span>
      <VideoInput onFile={pick} />
    </div>
  );
}

// Shows MB sent (a big file sits at 0% for a while), and says so when nothing has moved for a while.
function UploadProgress({ movieId, job }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, []);
  const { size, stuck } = uploadLabel(job, now);
  return (
    <div className="movie-upload" role="status">
      <span className="small">Upload aaguthu · {size} · {nativeUploads ? 'background la upload aagum, app ah close pannalaam' : 'screen on la irukum, app ah close pannadheenga'}</span>
      <progress max={100} value={job.pct || 0} aria-label="Upload" />
      {stuck ? (
        <span className="row between small">
          <b>Konja neramaa upload nagarala. Net check pannunga, illa cancel panni thirumba try pannunga.</b>
          <button type="button" className="btn btn-ghost sm" onClick={() => stopUpload(movieId)}>Cancel</button>
        </span>
      ) : null}
    </div>
  );
}

// Choosing the video: the phone's own picker in the Android app (so it can upload in the background), a file box on the website.
export function VideoInput({ onFile, file = null }) {
  const { toast } = useMaamoo();
  if (!nativeUploads) return <input type="file" accept="video/*" aria-label="Video choose pannunga" onChange={(e) => onFile(e.target.files?.[0] || null)} />;
  const choose = () => pickNativeVideo().then((f) => { if (f) onFile(f); }).catch((err) => { if (!/cancel/i.test(err?.message || '')) toast(err.message, 'error'); });
  return (
    <button type="button" className="btn btn-ghost" onClick={choose}>
      <UploadCloud size={16} /> {file ? file.name : 'Video choose pannunga'}
    </button>
  );
}
