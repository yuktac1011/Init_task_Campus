const { readData, writeData } = require('../utils/fileStorage');

let registrationInProgress = false;

const waitForRegistrationLock = async () => {
    while (registrationInProgress) {
        await new Promise(resolve => setTimeout(resolve, 10));
    }

    registrationInProgress = true;
};

const releaseRegistrationLock = () => {
    registrationInProgress = false;
};

exports.registerForEvent = async (req, res) => {
    await waitForRegistrationLock();

    try {
        const eventId = parseInt(req.params.id);
        const { userId } = req.body;

        // Validate input
        if (!Number.isInteger(eventId) || !Number.isInteger(Number(userId))) {
            return res.status(400).json({
                error: "Valid userId and eventId are required"
            });
        }

        const parsedUserId = Number(userId);

        const events = readData('events.json');
        const eventIndex = events.findIndex(e => e.id === eventId);

        if (eventIndex === -1) {
            return res.status(404).json({ error: "Event not found" });
        }

        const event = events[eventIndex];

        // Check duplicate registration
        const registrations = readData('registrations.json');

        const alreadyRegistered = registrations.some(
            r => r.eventId === eventId && r.userId === parsedUserId
        );

        if (alreadyRegistered) {
            return res.status(409).json({
                error: "User is already registered for this event"
            });
        }

        // Check capacity after acquiring lock
        if (event.registered >= event.capacity) {
            return res.status(409).json({
                error: "Event is full"
            });
        }

        // Simulate async operation
        await new Promise(resolve => setTimeout(resolve, 500));

        const newRegistration = {
            id: Date.now(),
            eventId: eventId,
            userId: parsedUserId,
            registeredAt: new Date().toISOString()
        };

        registrations.push(newRegistration);

        await writeData('registrations.json', registrations);

        events[eventIndex].registered += 1;

        await writeData('events.json', events);

        res.status(201).json({
            success: true,
            registration: newRegistration
        });
    } catch (err) {
        console.error(err);

        if (!res.headersSent) {
            res.status(500).json({
                error: "Internal server error"
            });
        }
    } finally {
        releaseRegistrationLock();
    }
};

exports.cancelRegistration = async (req, res) => {
    const eventId = parseInt(req.params.id);
    const userId = parseInt(req.params.userId);
    const requestingUserId = parseInt(req.headers['x-user-id']);

    // Secure auth check
    if (!requestingUserId || requestingUserId !== userId) {
        return res.status(403).json({
            error: "Unauthorized to cancel this registration"
        });
    }

    let registrations = readData('registrations.json');

    const regIndex = registrations.findIndex(
        r => r.eventId === eventId && r.userId === userId
    );

    if (regIndex === -1) {
        return res.status(404).json({
            error: "Registration not found"
        });
    }

    registrations.splice(regIndex, 1);
    await writeData('registrations.json', registrations);

    const events = readData('events.json');
    const eventIndex = events.findIndex(e => e.id === eventId);

    if (eventIndex !== -1) {
        events[eventIndex].registered = Math.max(
            0,
            events[eventIndex].registered - 1
        );

        await writeData('events.json', events);
    }

    res.json({ success: true });
};