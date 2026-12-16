
const User = require("../models/User");
const fs = require("fs");
const path = require("path");

// UPLOAD CERTIFICATE
const uploadCertificate = async (req, res) => {
    try {
        const { title, organization, issueDate } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({
                message: "Certificate title is required!"
            });
        }

        if (!req.file) {
            return res.status(400).json({
                message: "Please select a certificate file!"
            });
        }

        const certificate = {
            title: title.trim(),
            organization: organization || "",
            issueDate: issueDate || "",
            fileUrl: `/uploads/certificates/${req.file.filename}`,
            fileType: req.file.mimetype
        };

        const user = await User.findByIdAndUpdate(
            req.user.userId,
            {
                $push: {
                    certificates: certificate
                }
            },
            {
                new: true,
                runValidators: true
            }
        ).select("-password");

        if (!user) {
            fs.unlinkSync(req.file.path);

            return res.status(404).json({
                message: "User not found!"
            });
        }

        res.status(201).json({
            message: "Certificate uploaded successfully!",
            certificate
        });

    } catch (error) {
        console.log("Certificate Upload Error:", error);

        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        res.status(500).json({
            message: "Certificate upload failed!"
        });
    }
};

// GET MY CERTIFICATES
const getMyCertificates = async (req, res) => {
    try {
        const user = await User.findById(req.user.userId)
            .select("certificates");

        if (!user) {
            return res.status(404).json({
                message: "User not found!"
            });
        }

        res.status(200).json({
            message: "Certificates fetched successfully!",
            certificates: user.certificates
        });

    } catch (error) {
        console.log("Get Certificates Error:", error);

        res.status(500).json({
            message: "Unable to fetch certificates!"
        });
    }
};

module.exports = {
    uploadCertificate,
    getMyCertificates
};
