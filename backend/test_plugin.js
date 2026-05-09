module.exports = {
  onMessage: (data, io, db) => {
    // Check if the message contains the trigger word
    if (data.content.toLowerCase().includes('help')) {
      console.log('Plugin triggered by help message!');
      
      // Send an automated response as a Simcon Inject
      // Wait for a second to simulate processing
      setTimeout(() => {
        db.get("SELECT id FROM roles WHERE is_facilitator = 1", (err, role) => {
          if (!err && role) {
            const replyContent = `Automated Simcon System: You requested help. Please stand by for facilitator assistance.`;
            
            // Insert automated message into DB
            db.run(
              'INSERT INTO messages (sender_id, receiver_id, content, is_inject) VALUES (?, ?, ?, ?)',
              [role.id, data.sender_id, replyContent, 1],
              function(err) {
                if (!err) {
                  db.get(
                    `SELECT m.*, sender.name as sender_name, receiver.name as receiver_name 
                     FROM messages m
                     JOIN roles sender ON m.sender_id = sender.id
                     LEFT JOIN roles receiver ON m.receiver_id = receiver.id
                     WHERE m.id = ?`,
                    [this.lastID],
                    (err, newMsg) => {
                      if (!err) {
                        // Send private message back to sender
                        io.to(`role_${data.sender_id}`).emit('new_message', newMsg);
                        io.to(`role_${role.id}`).emit('new_message', newMsg); // To Simcon
                      }
                    }
                  );
                }
              }
            );
          }
        });
      }, 500);
    }
  }
};
