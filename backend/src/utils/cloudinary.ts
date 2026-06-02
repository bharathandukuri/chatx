import { v2 as cloudinary } from "cloudinary";
import { env } from "@/config/env.config";
import fs from "fs";

cloudinary.config({
  cloud_name: env.CLOUDINARY.CLOUD_NAME,
  api_key: env.CLOUDINARY.API_KEY,
  api_secret: env.CLOUDINARY.API_SECRET,
});

export const uploadFile = async (file: Express.Multer.File) => {
  try {
    const result = await cloudinary.uploader.upload(file.path, {
      folder: "chatx/uploads",
    });

    fs.unlinkSync(file.path);

    return result;
  } catch (error) {
    fs.unlinkSync(file.path);
    throw error;
  }
};

export const deleteFile = async (publicId: string) => {
  try {
    return await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.log(error);
    throw error;
  }
};

export const uploadAllFiles = async (files: Express.Multer.File[]) => {
  try {
    const uploads = files.map((file) => uploadFile(file));
    return await Promise.all(uploads);
  } catch (error) {
    console.log(error);
    throw error;
  }
};

export const deleteMultipleFiles = async (publicIds: string[]) => {
  try {
    const deletes = publicIds.map((publicId) => deleteFile(publicId));
    return await Promise.all(deletes);
  } catch (error) {
    console.log(error);
    throw error;
  }
};
