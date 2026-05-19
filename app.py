import os
import cv2
import base64
from flask import Flask, render_template, request, jsonify
from main import process_fish_image

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # Max 16MB file limit

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/process-image', methods=['POST'])
def process_image_route():
    if 'file' not in request.files:
        return jsonify({"error": "No file payload received"}), 400
        
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "Null filename attribute"}), 400

    try:
        img_bytes = file.read()
        annotated_img, fish_count, biomass_g, error = process_fish_image(img_bytes)
        
        if error:
            return jsonify({"error": error}), 500

        # Encode frame safely into Base64 to inject directly into HTML
        _, buffer = cv2.imencode('.jpg', annotated_img)
        img_base64 = base64.b64encode(buffer).decode('utf-8')

        return jsonify({
            "fish_count": fish_count,
            "biomass_g": biomass_g,
            "image_data": f"data:image/jpeg;base64,{img_base64}"
        })

    except Exception as e:
        return jsonify({"error": f"Internal Server Crash: {str(e)}"}), 500

if __name__ == '__main__':
    print("🚀 Initializing MSRIT Academic Mini Project Web App Instance...")
    app.run(debug=True, host='127.0.0.1', port=5000)