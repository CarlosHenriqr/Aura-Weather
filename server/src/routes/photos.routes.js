const { Router } = require("express");
const photosController = require("../controllers/photos.controller");

const router = Router();

router.get("/", photosController.getCityPhoto);

module.exports = router;
