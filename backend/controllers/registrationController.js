const { readData, writeData } = require('../utils/fileStorage');

exports.registerForEvent = async (req, res) => {
    const eventId = parseInt(req.params.id);
    const { userId } = req.body; 
    if (!userId) {
    return res.status(400).json({ error: "userId is required" });
}
    
    const events = readData('events.json');
    const eventIndex = events.findIndex(e => e.id === eventId);
    
    if (eventIndex === -1) {
        return res.status(404).json({ error: "Event not found" });
    }

    const event = events[eventIndex];

    await new Promise(resolve => setTimeout(resolve, 500));

const freshEvents = readData('events.json');
const freshIndex = freshEvents.findIndex(e => e.id === eventId);
if (freshEvents[freshIndex].registered >= freshEvents[freshIndex].capacity) {
    return res.status(400).json({ error: "Event is full" });
}

const registrations = readData('registrations.json');
    const alreadyRegistered = registrations.find(r => r.eventId === eventId && r.userId === parseInt(userId));
if (alreadyRegistered) {
    return res.status(400).json({ error: "Already registered for this event" });
}

    const newRegistration = {
        id: Date.now(),
        eventId: eventId,
        userId: parseInt(userId) || Math.floor(Math.random() * 1000) + 10,
        registeredAt: new Date().toISOString()
    };

    registrations.push(newRegistration);
    await writeData('registrations.json', registrations, res);

    // Update event registered count
    events[eventIndex].registered += 1;
    await writeData('events.json', events, res);

    res.status(201).json({ success: true, registration: newRegistration });
};

exports.cancelRegistration = async (req, res) => {
    const eventId = parseInt(req.params.id);
    const userId = parseInt(req.params.userId);
    const requestingUserId = parseInt(req.headers['x-user-id']);

    // Secure auth check: ensure requesting user matches the registration owner
    if (!requestingUserId || requestingUserId !== userId) {
        return res.status(403).json({ error: "Unauthorized to cancel this registration" });
    }

    let registrations = readData('registrations.json');
    const regIndex = registrations.findIndex(r => r.eventId === eventId && r.userId === userId);
    
    if (regIndex === -1) {
        return res.status(404).json({ error: "Registration not found" });
    }

    registrations.splice(regIndex, 1);
    await writeData('registrations.json', registrations, res);

    // Update event registered count
    const events = readData('events.json');
    const eventIndex = events.findIndex(e => e.id === eventId);
    if (eventIndex !== -1) {
        events[eventIndex].registered -= 1;
        await writeData('events.json', events, res);
    }

    res.json({ success: true });
};
