// Developed by Cosmin
// /pingonjoin — ping each new member in channels you pick (the ping deletes itself after 5 seconds).
// Slash and prefix (`) work the same way.

const {
    SlashCommandBuilder,
    ChannelType,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    MessageFlags,
    PermissionFlagsBits,
} = require('discord.js');
const { PingOnJoinChannel } = require('../../../database/schemas');
const pingOnJoinEvent = require('../../../events/pingOnJoinEvent');

const DELETE_SECONDS = pingOnJoinEvent.DELETE_AFTER_MS / 1000;

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pingonjoin')
        .setDescription('Ping new members when they join, in channels you pick (deleted after 5 seconds)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .setDMPermission(false)
        .addSubcommand(s => s.setName('add').setDescription('Add a channel that pings new members')
            .addChannelOption(o => o.setName('channel').setDescription('where to ping new members').setRequired(true)
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
        .addSubcommand(s => s.setName('remove').setDescription('Stop pinging new members in a channel')
            .addChannelOption(o => o.setName('channel').setDescription('the channel to remove').setRequired(true)
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
        .addSubcommand(s => s.setName('list').setDescription('See every channel that pings new members'))
        .addSubcommand(s => s.setName('test').setDescription('Send yourself a test ping in every configured channel')),

    name: 'pingonjoin',
    aliases: ['pingjoin', 'poj'],
    usage: '(add | remove | list | test)',
    description: 'Ping new members when they join, in channels you pick (deleted after 5 seconds)',
    category: 'utility',

    async execute(interactionOrMessage, args = []) {
        const isSlash = interactionOrMessage.isChatInputCommand?.();
        const guild = interactionOrMessage.guild;
        const member = interactionOrMessage.member;

        const box = (text, bad = false) => new ContainerBuilder()
            .setAccentColor(bad ? 0xED4245 : 0x2B2D31)
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(text));

        function reply(container, ephemeral = true) {
            const opts = {
                components: [container],
                flags: ephemeral ? MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral : MessageFlags.IsComponentsV2,
                allowedMentions: { users: [] },
            };
            return interactionOrMessage.reply(opts);
        }

        if (!guild) return reply(box('This command can only be used inside a server.', true));
        if (!member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
            return reply(box('You need the **Manage Messages** permission to use this command.', true));
        }

        let sub;
        let channel = null;
        if (isSlash) {
            sub = interactionOrMessage.options.getSubcommand();
            if (sub === 'add' || sub === 'remove') channel = interactionOrMessage.options.getChannel('channel');
        } else {
            sub = args[0]?.toLowerCase();
            args = args.slice(1);
            if (sub === 'add' || sub === 'remove') {
                channel = interactionOrMessage.mentions.channels?.first?.()
                    || (args[0] && guild.channels.cache.get(args[0].replace(/\D/g, '')));
            }
        }

        if (sub === 'add') {
            if (!channel) return reply(box('Which channel? Usage: `pingonjoin add #channel`', true));
            if (![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) {
                return reply(box('Pick a text channel.', true));
            }
            const me = guild.members.me;
            if (!channel.permissionsFor(me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
                return reply(box(`I can't post in <#${channel.id}>. I need **View Channel** and **Send Messages** there.`, true));
            }
            const [row, created] = await PingOnJoinChannel.findOrCreate({
                where: { guildId: guild.id, channelId: channel.id },
                defaults: { guildId: guild.id, channelId: channel.id },
            });
            void row;
            return reply(box(created
                ? `Ping on join added for <#${channel.id}>.\n-# New members get pinged here, and the ping deletes itself after ${DELETE_SECONDS} seconds.`
                : `<#${channel.id}> already pings new members.`));
        }

        if (sub === 'remove') {
            if (!channel) return reply(box('Which channel? Usage: `pingonjoin remove #channel`', true));
            const n = await PingOnJoinChannel.destroy({ where: { guildId: guild.id, channelId: channel.id } });
            return reply(box(n
                ? `<#${channel.id}> no longer pings new members.`
                : `<#${channel.id}> isn't set up for ping on join.`));
        }

        if (sub === 'list') {
            const rows = await PingOnJoinChannel.findAll({ where: { guildId: guild.id }, order: [['createdAt', 'ASC']] });
            if (!rows.length) {
                return reply(box(`No channels ping new members yet.\n-# Add one with \`pingonjoin add #channel\`.`, false));
            }
            const list = rows.map((r) => `<#${r.channelId}>`).join('\n');
            return reply(box(`**Ping on join channels**\n${list}\n-# Each new member gets pinged here, and the ping deletes itself after ${DELETE_SECONDS} seconds.`), false);
        }

        if (sub === 'test') {
            const rows = await PingOnJoinChannel.findAll({ where: { guildId: guild.id } });
            if (!rows.length) {
                return reply(box('No channels set up yet. Add one first with `pingonjoin add #channel`.', true));
            }
            const sent = await pingOnJoinEvent.sendPing(member);
            if (!sent) return reply(box('I couldn\'t send the test ping. Check I can see and post in the configured channels.', true));
            return reply(box(`Test ping sent to ${sent} channel${sent === 1 ? '' : 's'}. It deletes itself after ${DELETE_SECONDS} seconds.`));
        }

        return reply(box('Usage: `pingonjoin add #channel` · `pingonjoin remove #channel` · `pingonjoin list` · `pingonjoin test`', true));
    },
};
