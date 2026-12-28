export type CallLine = { who: 'caller' | 'agent'; at: number; text: string };

export type UseCase = {
    id: string;
    title: string;
    summary: string;
    /** Fills the agent builder's description box. */
    prompt: string;
    /** A written example for the landing page, never a real call. */
    sample?: { tab: string; lines: CallLine[]; result: string };
};

export const USE_CASES: UseCase[] = [
    {
        id: 'clinic',
        title: 'Clinic reception',
        summary: 'Books, moves and cancels appointments, and passes urgent calls to staff.',
        prompt: 'Build a receptionist for my clinic that answers incoming calls. It should greet the caller, ask whether they are a new or returning patient, and book, move or cancel an appointment. Collect the full name, phone number, reason for the visit and preferred day and time, then read the details back to confirm. Answer questions about opening hours, address and fees from the information I give it. Never give medical advice. If the caller describes an emergency or asks for a person, transfer the call to our front desk.',
        sample: {
            tab: 'Clinic',
            lines: [
                { who: 'agent', at: 2, text: 'Good morning, City Clinic. How can I help you?' },
                { who: 'caller', at: 6, text: 'I need to see the dentist. Is Thursday possible?' },
                { who: 'agent', at: 11, text: 'Thursday has 11:30 in the morning or 5 in the evening. Which is better?' },
                { who: 'caller', at: 16, text: 'Five is good.' },
                { who: 'agent', at: 21, text: 'Booked for Thursday at 5. May I have your name for the appointment?' },
            ],
            result: 'Appointment booked',
        },
    },
    {
        id: 'restaurant',
        title: 'Restaurant bookings',
        summary: 'Takes table reservations and answers questions about the menu.',
        prompt: 'Build a host for my restaurant that answers incoming calls and takes table reservations. Ask for the date, time, number of guests, name and phone number, and any allergies or special occasion. Read the booking back before confirming it. Answer questions about the menu, vegetarian options, opening hours and parking from the information I give it. For groups larger than 10 people, or complaints, offer to transfer the call to the manager.',
        sample: {
            tab: 'Restaurant',
            lines: [
                { who: 'agent', at: 2, text: 'Hello, thanks for calling. Would you like to book a table?' },
                { who: 'caller', at: 6, text: 'Yes, tonight at 8, for six people. Two of us are vegetarian.' },
                { who: 'agent', at: 12, text: 'A table for six at 8 tonight. We have a full vegetarian menu. Any allergies?' },
                { who: 'caller', at: 18, text: 'One of us can’t have peanuts.' },
                { who: 'agent', at: 23, text: 'I’ve noted no peanuts for one guest. What name should I put it under?' },
            ],
            result: 'Table reserved, allergy noted',
        },
    },
    {
        id: 'jewellery',
        title: 'Shop enquiries',
        summary: 'Answers product questions and books store visits or video calls.',
        prompt: 'Build an assistant for my jewellery shop that answers incoming calls. Find out what the caller is looking for, the occasion, their budget range and when they need it. Answer questions about shop hours, address, making charges and exchange policy from the information I give it. Never quote a gold rate or a final price: say that the shop will confirm it. Offer to book a store visit or a video call, and collect the name, phone number and preferred time. If the caller asks about an existing order, transfer the call to the shop.',
        sample: {
            tab: 'Shop',
            lines: [
                { who: 'agent', at: 2, text: 'Hello, you’ve reached the shop. What are you looking for today?' },
                { who: 'caller', at: 6, text: 'A necklace set for my sister’s wedding in February.' },
                { who: 'agent', at: 11, text: 'Congratulations to her. Would you like to visit us, or see some sets on a video call first?' },
                { who: 'caller', at: 17, text: 'A video call. Saturday afternoon?' },
                { who: 'agent', at: 21, text: 'Saturday at 3 is free. I’ll send the link to this number.' },
            ],
            result: 'Video call booked',
        },
    },
    {
        id: 'leads',
        title: 'Lead follow-up',
        summary: 'Calls new enquiries, asks about need and budget, and books a demo.',
        prompt: 'Build an outbound agent that calls people who filled in our enquiry form. Say who is calling and why in the first sentence, and ask if it is a good time. Find out what they need, their budget range, their timeline and who makes the decision. If they are a good fit, offer two times for a demo and confirm one. If they are busy, ask when to call back. If they are not interested or ask not to be called, thank them, end the call politely and record it.',
        sample: {
            tab: 'Lead follow-up',
            lines: [
                { who: 'agent', at: 2, text: 'Hi, I’m calling about the enquiry you sent us this morning. Is this a good time?' },
                { who: 'caller', at: 8, text: 'Sure, two minutes.' },
                { who: 'agent', at: 11, text: 'What are you hoping to fix, and by when?' },
                { who: 'caller', at: 15, text: 'We miss calls after 7. We’d like it sorted this month.' },
                { who: 'agent', at: 22, text: 'That fits. Could you do a short demo tomorrow at 4?' },
            ],
            result: 'Demo booked, needed this month',
        },
    },
    {
        id: 'property',
        title: 'Property enquiries',
        summary: 'Learns what a buyer or tenant wants and books site visits.',
        prompt: 'Build an agent for my property business that answers incoming enquiries. Ask whether the caller wants to buy or rent, the area, number of rooms, budget range and when they want to move. Answer questions about our listings from the information I give it, and say so when something is not listed. Offer to book a site visit, and collect the name, phone number and preferred day. Transfer the call to a sales person if the caller wants to negotiate a price.',
    },
    {
        id: 'admissions',
        title: 'Admissions desk',
        summary: 'Answers questions on courses, fees and dates, and books campus visits.',
        prompt: 'Build an admissions assistant for my institute that answers incoming calls. Find out which course the caller is interested in, the student’s last qualification and the city they live in. Answer questions about eligibility, fees, dates and documents from the information I give it. Never promise admission or a scholarship. Offer a campus visit or a call back from a counsellor, and collect the student’s name, phone number and preferred time.',
    },
    {
        id: 'reminders',
        title: 'Appointment reminders',
        summary: 'Calls before each visit to confirm, move or cancel it.',
        prompt: 'Build an outbound agent that calls customers one day before their appointment. Use the customer name, appointment date and time from the contact list. Remind them of the appointment and ask whether they can still come. If they need another time, ask for two options and record them. If they cancel, record the reason. Keep the call under one minute. If voicemail answers, leave a short reminder with the date and time.',
    },
    {
        id: 'feedback',
        title: 'Customer feedback',
        summary: 'Calls after a purchase or visit and records what people say.',
        prompt: 'Build an outbound agent that calls customers after a purchase or visit to ask for feedback. Say who is calling, and that it takes one minute. Ask for a rating from 1 to 5, the main reason for that rating, and one thing we could do better. Do not argue or offer refunds. If the rating is 1 or 2, apologise and ask if a manager may call them back. Record the rating, the reason and whether a call back is wanted.',
    },
];
