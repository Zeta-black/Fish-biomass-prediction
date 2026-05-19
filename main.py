import cv2
import requests
import supervision as sv
import numpy as np

# --- CONFIGURATION ---
API_KEY = "HhAaHaUp4rVjdZHE43Gh"
MODEL_ID = "biomass-estimation/7"

def get_predictions(img_bytes):
    """Sends resized image bytes to Roboflow Hosted API."""
    url = f"https://detect.roboflow.com/{MODEL_ID}?api_key={API_KEY}"
    try:
        response = requests.post(url, files={"file": img_bytes})
        if response.status_code != 200:
            return {"error": f"API Error ({response.status_code}): {response.text}"}
        return response.json()
    except Exception as e:
        return {"error": str(e)}

def process_fish_image(image_bytes):
    """
    Processes a single fish image from standard in-memory uploaded stream.
    Returns: (annotated_image, fish_count, biomass_g, error_message)
    """
    try:
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if img is None:
            return None, 0, 0, "Could not parse or decode uploaded image file."

        # Keep width scaled down to 800px to optimize upload latency
        height, width = img.shape[:2]
        target_width = 800
        scale = target_width / width
        resized_img = cv2.resize(img, (target_width, int(height * scale)))

        _, img_encoded = cv2.imencode('.jpg', resized_img)
        data = get_predictions(img_encoded.tobytes())

        if data and "predictions" in data:
            detections = sv.Detections.from_inference(data)
            fish_count = len(detections)
            
            # Formulate requested baseline: wt = count * 1 gram
            biomass_g = fish_count * 1

            # Supervision rendering layers
            box_annotator = sv.BoxAnnotator(thickness=2)
            label_annotator = sv.LabelAnnotator(text_scale=0.5)

            annotated_img = box_annotator.annotate(scene=resized_img.copy(), detections=detections)
            annotated_img = label_annotator.annotate(scene=annotated_img, detections=detections)

            return annotated_img, fish_count, biomass_g, None
        else:
            error_msg = data.get('message', 'Inference Failure') if data else 'Empty payload'
            return None, 0, 0, f"Model Error: {error_msg}"

    except Exception as e:
        return None, 0, 0, f"Engine Pipeline Failure: {str(e)}"