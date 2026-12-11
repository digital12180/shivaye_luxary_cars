import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import appointmentRoutes from "./routes/appointment.routes.js";
import campaignRoutes from "./routes/campaign.routes.js";
import customerRoutes from "./routes/customer.routes.js";
import leadRoutes from "./routes/lead.routes.js";
import leadActivityRoutes from "./routes/leadActivity.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import reservationRoutes from "./routes/reservation.routes.js";
import saleRoutes from "./routes/sale.routes.js";
import vehicleRoutes from "./routes/vehicle.routes.js";
import brandRoutes from "./routes/brand.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import followUpRoutes from "./routes/followUp.routes.js"
import userPermissionRoutes from "./routes/permission.routes.js"
import roleRoutes from "./routes/role.routes.js"
import sellRequestRoutes from "./routes/sellRequest.routes.js";
import { wa } from "./utils/whatsapp.js"


import { notFound, errorHandler } from "./middleware/error.middleware.js";
import services from './services/appservice.email.js';

// 1. Email OTP test
await services.email.sendTestEmail();

// 2. WhatsApp template test (enquiry template)
await services.whatsapp.sendLeadCreateMessage(
  '+919876543210',
  'Test Customer',
  'Mercedes S-Class',
  'test@example.com'
);
const r = await wa.sendLeadCreateMessage("+919876543210","car1", "cars");

// 3. Verify SID wala function safely return karega null
// const r = await services.otp.sendWhatsAppOtpVerify('+919876543210');
console.log(r);  // null — crash nahi hua ✅
const app = express();

// ✅ Allowed origins
const allowedOrigins = [
  "http://localhost:3000",
  "https://shivaye-luxury-cars-crm.vercel.app",
  "https://shivaye-luxury-cars-frontend.vercel.app",
  "https://shivaye-luxury-cars-crm.onrender.com",
  "https://shivaye-frontend-lovat.vercel.app",
  "https://shivaye-frontend.onrender.com",
  "https://shivaye-crm.netlify.app",
  "https://shivaye-luxury-cars.netlify.app",
  "https://shivaye-luxury-cars-crm-rosy.vercel.app",
  '*'
];

const corsOptions = {
  origin: function (origin, callback) {
    // allow requests with no origin (Postman, mobile apps, server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
};

app.set("trust proxy", 1)
// ✅ Handle preflight for all routes
// app.options(cors(corsOptions));
app.use(cors(corsOptions));

// Webhook needs raw body, so keep it before express.json()
app.use("/api/v1/payments/webhook", express.raw({ type: "application/json" }));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/analytics", analyticsRoutes);
app.use("/api/v1/appointments", appointmentRoutes);
app.use("/api/v1/campaigns", campaignRoutes);
app.use("/api/v1/customers", customerRoutes);
app.use("/api/v1/leads", leadRoutes);
app.use("/api/v1/lead-activities", leadActivityRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/reservations", reservationRoutes);
app.use("/api/v1/sales", saleRoutes);
app.use("/api/v1/vehicles", vehicleRoutes);
app.use("/api/v1/brands", brandRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/follow-ups", followUpRoutes);
app.use("/api/v1/users/:id/permissions", userPermissionRoutes);
app.use("/api/v1/roles", roleRoutes);
app.use("/api/v1/sell-requests", sellRequestRoutes);



app.use(notFound);
app.use(errorHandler);

export default app;