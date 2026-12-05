import { Request, Response } from 'express';
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import Product from '../models/Product';
import { PRODUCT_CATEGORIES } from '../models/Product';

export const getProducts = async (req: Request, res: Response): Promise<any> => {
  try {
    const { search, category } = req.query;
    const query: any = { active: true };

    if (search) query.name = new RegExp(search as string, 'i');
    if (category && category !== 'الكل') query.category = category;

    const products = await Product.find(query).sort({ name: 1 });
    res.json(products);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const getCategories = async (_req: Request, res: Response): Promise<any> => {
  res.json(PRODUCT_CATEGORIES);
};

export const getProductById = async (req: Request, res: Response): Promise<any> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ message: 'معرف المنتج غير صالح' });
    }
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'المنتج مش موجود' });
    res.json(product);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const createProduct = async (req: Request, res: Response): Promise<any> => {
  try {
    const { name, price, stock, category } = req.body;
    if (!name || price === undefined) {
      return res.status(400).json({ message: 'اسم المنتج والسعر مطلوبين' });
    }

    const numPrice = Number(price);
    if (isNaN(numPrice) || numPrice < 0) {
      return res.status(400).json({ message: 'السعر يجب أن يكون رقماً موجباً أو صفراً' });
    }

    if (stock !== undefined) {
      const numStock = Number(stock);
      if (isNaN(numStock) || numStock < 0) {
        return res.status(400).json({ message: 'المخزون يجب أن يكون رقماً موجباً أو صفراً' });
      }
    }

    if (category && !PRODUCT_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'تصنيف المنتج غير صالح' });
    }

    const imageUrl = typeof req.body.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
    const bodyImage = typeof req.body.image === 'string' ? req.body.image.trim() : '';

    const image = (req as any).file
      ? `/uploads/products/${(req as any).file.filename}`
      : (imageUrl || bodyImage);

    const product = await Product.create({ ...req.body, price: numPrice, image });
    res.status(201).json(product);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const updateProduct = async (req: Request, res: Response): Promise<any> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ message: 'معرف المنتج غير صالح' });
    }
    const updateData: any = { ...req.body };
    delete updateData.imageUrl;

    if (updateData.price !== undefined) {
      const numPrice = Number(updateData.price);
      if (isNaN(numPrice) || numPrice < 0) {
        return res.status(400).json({ message: 'السعر يجب أن يكون رقماً موجباً أو صفراً' });
      }
      updateData.price = numPrice;
    }
    if (updateData.stock !== undefined) {
      const numStock = Number(updateData.stock);
      if (isNaN(numStock) || numStock < 0) {
        return res.status(400).json({ message: 'المخزون يجب أن يكون رقماً موجباً أو صفراً' });
      }
      updateData.stock = numStock;
    }
    if (updateData.category && !PRODUCT_CATEGORIES.includes(updateData.category)) {
      return res.status(400).json({ message: 'تصنيف المنتج غير صالح' });
    }

    // If a new image file was uploaded
    if ((req as any).file) {
      // Delete old local uploaded image if exists
      const existing = await Product.findById(req.params.id);
      if (existing?.image && !existing.image.startsWith('http')) {
        const oldPath = path.join(process.cwd(), existing.image);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      updateData.image = `/uploads/products/${(req as any).file.filename}`;
    } else if (typeof req.body.imageUrl === 'string' && req.body.imageUrl.trim()) {
      updateData.image = req.body.imageUrl.trim();
    } else if (typeof req.body.image === 'string' && req.body.image.trim()) {
      updateData.image = req.body.image.trim();
    }

    const product = await Product.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    });
    if (!product) return res.status(404).json({ message: 'المنتج مش موجود' });
    res.json(product);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const deleteProduct = async (req: Request, res: Response): Promise<any> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ message: 'معرف المنتج غير صالح' });
    }
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { active: false },
      { new: true }
    );
    if (!product) return res.status(404).json({ message: 'المنتج مش موجود' });
    res.json({ message: 'تم حذف المنتج' });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};
