
const express = require("express");
const router = express.Router();

const upload = require("../middleware/uploadMiddleware");
const authMiddleware = require("../middleware/authMiddleware");

const {
    uploadCertificate,
    getMyCertificates
} = require("../controllers/certificateController");

// Upload Certificate
router.post(
    "/upload",
    authMiddleware,
    upload.single("certificate"),
    uploadCertificate
);

// Get My Certificates
router.get(
    "/my-certificates",
    authMiddleware,
    getMyCertificates
);

module.exports = router;
