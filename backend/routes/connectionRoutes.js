
const express = require("express");
const router = express.Router();

const {
    sendRequest,
    getReceivedRequests,
    updateRequest,
    getAcceptedConnections,
    deleteConnection
} = require("../controllers/connectionController");

const verifyToken = require("../middleware/verifyToken");

// Send connection request
router.post("/send", verifyToken, sendRequest);

// Get received pending requests
router.get("/received", verifyToken, getReceivedRequests);

// Get accepted connections
router.get("/accepted", verifyToken, getAcceptedConnections);

// Accept or reject request
router.put("/:id", verifyToken, updateRequest);

// Delete accepted connection
router.delete("/:id", verifyToken, deleteConnection);

module.exports = router;
