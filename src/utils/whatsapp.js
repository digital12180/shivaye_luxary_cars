
import dotenv from 'dotenv';
dotenv.config();
import twilio from 'twilio';


console.log('TWILIO_ACCOUNT_SID:', process.env.TWILIO_ACCOUNT_SID);
console.log('TWILIO_AUTH_TOKEN:', process.env.TWILIO_AUTH_TOKEN);
// Twilio Client Initialize
const client = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
);

console.log('FROM_WHATSAPP:', `whatsapp:${process.env.TWILIO_PHONE_NUMBER}`);
// Aapka WhatsApp Sender Number (+ ke sath, bina 'whatsapp:' prefix ke)
const FROM_WHATSAPP = `whatsapp:${process.env.TWILIO_PHONE_NUMBER}`;

// ==========================================
// APPROVED TEMPLATE SIDs
// ==========================================
const TEMPLATES = {
    booking_confirmation: 'HX0d073d1438eecc8d18b41453fe36ae45', // 5 Variables
    enquiry: 'HXc3f4a1cd66c13c6742e48852ab64f111',              // 2 Variables
    reservation: 'HXfe193497fc7824c059f6c1f61e0c048f',          // 7 Variables
    login_otp: 'HXe61ba23d558019a6cff062aa27d31552'             // 1 Variable (OTP)
};

/**
 * 1. Base function: Template message bhejne ke liye (Business Notifications)
 */
async function sendTemplateMessage(toNumber, contentSid, variables = {}) {
    try {
        const message = await client.messages.create({
            from: FROM_WHATSAPP,
            to: `whatsapp:${toNumber}`,
            contentSid: contentSid,
            // Agar variables empty hain, toh Twilio ko undefined bhein
            contentVariables: Object.keys(variables).length > 0
                ? JSON.stringify(variables)
                : undefined,
        });
        console.log(`✅ Notification sent! SID: ${message.sid}`);
        return message;
    } catch (error) {
        console.error('❌ Notification failed:', error.message);
        throw error;
    }
}

// ==========================================
// AAPKE 4 SCENARIOS (Business Notifications)
// ==========================================

// 4) Lead Create -> (Mapping to Enquiry Template: {{1}}=Name, {{2}}=Car Name)
async function sendLeadCreateMessage(toNumber, customerName, carName) {
    console.log(`Sending Lead Create Message to ${toNumber} for ${customerName} regarding ${carName}`);
    return await sendTemplateMessage(toNumber, TEMPLATES.enquiry, {
        "1": customerName,
        "2": carName,
    });
}

// 5) Car Sold -> (Mapping to Reservation Template: {{1}}=Name, {{2}}=ResID, {{3}}=Car, {{4}}=Date, {{5}}=Time, {{6}}=Valid Date, {{7}}=Valid Time)
async function sendCarSoldMessage(toNumber, customerName, carName, soldDate) {
    // Note: Aapke paas exact "Car Sold" ka template nahi hai, toh maine reservation template use kiya hai
    // Aap variables ko apni zarurat ke hisaab se adjust kar sakte hain
    return await sendTemplateMessage(toNumber, TEMPLATES.reservation, {
        "1": customerName,
        "2": "SOLD", // Reservation ID ki jagah
        "3": carName,
        "4": soldDate,
        "5": "N/A",
        "6": "N/A",
        "7": "N/A"
    });
}

// 6) Reservation Confirm -> (Mapping to Reservation Template)
async function sendReservationConfirmMessage(toNumber, data) {
    // data object example: { name, resId, car, date, time, validDate, validTime }
    return await sendTemplateMessage(toNumber, TEMPLATES.reservation, {
        "1": data.name,
        "2": data.resId,
        "3": data.car,
        "4": data.date,
        "5": data.time,
        "6": data.validDate,
        "7": data.validTime
    });
}

// 7) Appointment Create / Booking Confirm -> (Mapping to Booking Confirmation Template)
async function sendBookingConfirmationMessage(toNumber, data) {
    // data object example: { name, bookingId, car, date, time }
    return await sendTemplateMessage(toNumber, TEMPLATES.booking_confirmation, {
        "1": data.name,
        "2": data.bookingId,
        "3": data.car,
        "4": data.date,
        "5": data.time
    });
}

// ==========================================
// OTP BHEJNE KE LIYE (Twilio Verify Service)
// ==========================================
/**
 * OTP bhejne ke liye. Kyunki aapne TWILIO_USE_VERIFY=true kiya hai, 
 * Twilio Verify internally 'login_otp' template ko use karega.
 */
async function sendOTP(toNumber) {
    try {
        const verification = await client.verify.v2
            .services(process.env.TWILIO_VERIFY_SERVICE_SID)
            .verifications.create({
                to: `whatsapp:${toNumber}`, // Verify mein channel ke sath whatsapp prefix lagta hai
                channel: 'whatsapp',
            });
        console.log(`✅ OTP sent to ${toNumber}`);
        return verification;
    } catch (error) {
        console.error('❌ OTP failed:', error.message);
        throw error;
    }
}

// OTP Verify karne ka function
async function verifyOTP(toNumber, code) {
    try {
        const check = await client.verify.v2
            .services(process.env.TWILIO_VERIFY_SERVICE_SID)
            .verificationChecks.create({
                to: `whatsapp:${toNumber}`,
                code: code,
            });
        console.log(`✅ OTP status: ${check.status}`);
        return check;
    } catch (error) {
        console.error('❌ OTP verify failed:', error.message);
        throw error;
    }
}

// Export all functions
export const wa = {
    sendTemplateMessage,
    sendLeadCreateMessage,
    sendCarSoldMessage,
    sendReservationConfirmMessage,
    sendBookingConfirmationMessage,
    sendOTP,
    verifyOTP
};