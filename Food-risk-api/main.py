from flask import Flask, request, jsonify

app = Flask(__name__)

@app.route("/", methods=["GET"])
def health():
    return "Food Donation API is running"

@app.route("/analyze-food", methods=["POST"])
def analyze_food():
    if "image" not in request.files:
        return jsonify({"error": "No image uploaded"}), 400

    image = request.files["image"]

    # TEMP RESPONSE (we'll add ML later)
    return jsonify({
        "food_type": "unknown",
        "estimated_quantity": "unknown",
        "eligibility": "PENDING",
        "message": "Backend working. ML not connected yet."
    })

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8080)
