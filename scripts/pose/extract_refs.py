"""Run from project root with mediapipe and Pillow installed."""
import json
from urllib.request import urlopen
from pathlib import Path
import mediapipe as mp
from PIL import Image
import numpy as np

vision = mp.tasks.vision
path = Path("src/lib/pose/refs.json")
refs = json.loads(path.read_text())
with urlopen("https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task", timeout=60) as response:
    model = response.read()
options = vision.PoseLandmarkerOptions(
    base_options=mp.tasks.BaseOptions(model_asset_buffer=model),
    min_pose_detection_confidence=0.3, min_pose_presence_confidence=0.3)
with vision.PoseLandmarker.create_from_options(options) as detector:
    for key, ref in refs.items():
        img = Image.open(f"public/art/moves/{key}.webp").convert("RGB")
        result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.array(img)))
        if not result.pose_world_landmarks:
            print("Missing", key)
            ref.pop("world", None)
            continue
        ref["world"] = [[round(n, 5) for n in (p.x, p.y, p.z, p.visibility)]
                        for p in result.pose_world_landmarks[0]]
path.write_text(json.dumps(refs, separators=(",", ":"), allow_nan=False))
