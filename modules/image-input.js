// modules/image-input.js
import { api, setCardStatus } from '../app.js';

export function initImageInput(onCoordinatesFound) {
  const dropZone = document.getElementById('drop-zone');
  const imgInput = document.getElementById('img-input');
  const dropPreview = document.getElementById('drop-preview');
  const previewImg = document.getElementById('preview-img');
  const exifStatus = document.getElementById('exif-status');
  const clearImgBtn = document.getElementById('clear-img');
  const dropZoneInner = document.querySelector('.drop-zone-inner');
  const locationInput = document.getElementById('location-input');
  const scanBtn = document.getElementById('scan-btn');
  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.add('drag-over');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.remove('drag-over');
    }, false);
  });

  dropZone.addEventListener('drop', (e) => {
    const files = e.dataTransfer.files;
    if (files.length) handleFile(files[0]);
  });

  imgInput.addEventListener('change', (e) => {
    if (e.target.files.length) handleFile(e.target.files[0]);
  });

  dropZoneInner.addEventListener('click', (e) => {
    if (!e.target.classList.contains('drop-browse')) {
      imgInput.click();
    }
  });

  clearImgBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    imgInput.value = '';
    dropPreview.hidden = true;
    dropZoneInner.style.display = 'flex';
    exifStatus.textContent = '';
  });

  async function handleFile(file) {
    if (!file.type.startsWith('image/')) {
      alert('File must be an image.');
      return;
    }

    // ---- Preview first, nothing else matters until this works ----
    const reader = new FileReader();

    reader.onload = (e) => {
      previewImg.src = e.target.result;
      dropZoneInner.style.display = 'none';
      dropPreview.hidden = false;
      exifStatus.textContent = 'Parsing EXIF...';
      exifStatus.style.color = '';

      // Kick off AI fetch non-blocking — don't let it break the UI
      sendToAI(e.target.result).catch(err => {
        console.error('[AI FETCH ERROR]', err);
      });

      // Parse EXIF
      try {
        EXIF.getData(file, function () {
          const lat = EXIF.getTag(this, 'GPSLatitude');
          const lon = EXIF.getTag(this, 'GPSLongitude');
          const latRef = EXIF.getTag(this, 'GPSLatitudeRef') || 'N';
          const lonRef = EXIF.getTag(this, 'GPSLongitudeRef') || 'E';

          if (lat && lon) {
            const latDec = convertDMSToDD(lat[0], lat[1], lat[2], latRef);
            const lonDec = convertDMSToDD(lon[0], lon[1], lon[2], lonRef);
            exifStatus.textContent = `📍 GPS Coordinates Found: ${latDec.toFixed(5)}, ${lonDec.toFixed(5)}`;
            exifStatus.style.color = 'var(--accent-g)';

            if (onCoordinatesFound) {
              setTimeout(() => onCoordinatesFound({ lat: latDec, lng: lonDec }), 1500);
            }
          } else {
            exifStatus.textContent = '⚠ No GPS EXIF metadata found in this image.';
            exifStatus.style.color = 'var(--accent-y)';
          }
        });
      } catch (err) {
        console.error('[EXIF ERROR]', err);
        exifStatus.textContent = '⚠ Metadata parsing failed.';
        exifStatus.style.color = 'var(--accent-r)';
      }
    };

    reader.onerror = (err) => {
      console.error('[FileReader ERROR]', err);
      exifStatus.textContent = '⚠ Could not read file.';
      exifStatus.style.color = 'var(--accent-r)';
    };

    reader.readAsDataURL(file);
  }

  // Separated so fetch errors never touch the preview/EXIF flow
  async function sendToAI(imagePath) {
    if (!imagePath) {
      console.error('No image path provided to sendToAI');
      return;
    }

    const response = await fetch(api('/api/ai'), {
      method: 'POST',
      body: JSON.stringify({ imagePath }),
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const json = await response.json();
    console.log('[AI RESPONSE]', json.location);
    locationInput.value = json.location;
    scanBtn.disabled = false;

  }
}

function convertDMSToDD(degrees, minutes, seconds, direction) {
  let dd = degrees + minutes / 60 + seconds / (60 * 60);
  if (direction === 'S' || direction === 'W') {
    dd = dd * -1;
  }
  return dd;
}