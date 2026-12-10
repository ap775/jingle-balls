// Developed by Cosmin
// module : pingOnJoinEvent
// jingle balls — pings each new member in the server's configured channels,
// then deletes the ping after 5 seconds.

const { PermissionFlagsBits } = require('discord.js');
const { PingOnJoinChannel } = require('../database/schemas');

const DELETE_AFTER_MS = 5000;

/** The ping a new member gets. Kept short: a mention plus one welcome line. */
function pingContent(member) {
    return `<@${member.id}> welcome to **${member.guild.name}**!`;
}

/** Send the join ping to every channel configured for this guild. Returns how many were sent. */
async function sendPing(member) {
    const rows = await PingOnJoinChannel.findAll({ where: { guildId: member.guild.id } });
    let sent = 0;
    for (const row of rows) {
        try {
            let channel = member.guild.channels.cache.get(row.channelId);
            if (!channel) channel = await member.guild.channels.fetch(row.channelId).catch(() => null);
            if (!channel || typeof channel.send !== 'function') continue;
            const me = member.guild.members.me;
            if (!channel.permissionsFor(me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) continue;
            const msg = await channel.send({
                content: pingContent(member),
                // the client's global allowedMentions only parses users, but be explicit so the ping always notifies
                allowedMentions: { parse: ['users'] },
            });
            sent++;
            setTimeout(() => msg.delete().catch(() => {}), DELETE_AFTER_MS);
        } catch (e) {
            console.error('Ping on join error:', e.message);
        }
    }
    return sent;
}

module.exports = {
    name: 'guildMemberAdd',
    DELETE_AFTER_MS,
    sendPing,

    async execute(member) {
        try {
            if (!member?.guild || member.user?.bot) return; // never ping bots
            await sendPing(member);
        } catch (e) {
            console.error('Ping on join error:', e.message);
        }
    },
};
