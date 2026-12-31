import React, { useEffect, useMemo, useState } from "react"

import {
    Alert,
    Box,
    Button,
    Card,
    Chip,
    CircularProgress,
    Dialog,
    Divider,
    Grid,
    IconButton,
    Skeleton,
    Stack,
    Tooltip,
    Typography
} from "@mui/material"
import { UndoOutlined } from "@ant-design/icons"
import { DateRange } from "react-date-range"
import moment from "moment"
import { toast } from "react-toastify"

import 'react-date-range/dist/styles.css'
import 'react-date-range/dist/theme/default.css'

import { closeDatesForAll, getClosedDates, reopenDatesForAll } from "services/propertiesService"

const EMPTY_RANGE = { startDate: null, endDate: new Date(""), key: 'selection' }

function datesInRange (startDate, endDate) {
    if (!startDate || !endDate || isNaN(endDate)) { return [] }
    const dates = []
    const cursor = moment(startDate).startOf('day')
    const last = moment(endDate).startOf('day')
    while (cursor.isSameOrBefore(last)) {
        dates.push(cursor.format('YYYY-MM-DD'))
        cursor.add(1, 'day')
    }
    return dates
}

function describeDates (dates) {
    if (dates.length === 0) { return '' }
    const first = moment(dates[0]).format('ddd, D MMM YYYY')
    if (dates.length === 1) { return first }
    return `${first} – ${moment(dates[dates.length - 1]).format('ddd, D MMM YYYY')} (${dates.length} days)`
}

/**
 * Close or reopen dates on every room of every place in one go, e.g. for a
 * public holiday or a company-wide blackout. Per-room dates are still edited
 * in each room's Disable Dates calendar; this page writes to the same list.
 */
function ClosedDates () {

    const [ range, setRange ] = useState(EMPTY_RANGE)
    const [ closed, setClosed ] = useState([])
    const [ totalRooms, setTotalRooms ] = useState(0)
    const [ loading, setLoading ] = useState(true)
    const [ saving, setSaving ] = useState(false)
    // { action: 'close' | 'reopen', dates: [...] } while the confirm dialog is open
    const [ confirm, setConfirm ] = useState(null)

    useEffect(() => {
        load()
    }, [])

    const load = async () => {
        setLoading(true)
        let { data, error } = await getClosedDates()
        setLoading(false)
        if (error) { toast.error(error) }
        if (data) {
            setClosed(data.dates || [])
            setTotalRooms(data.totalRooms || 0)
        }
    }

    const selected = useMemo(() => datesInRange(range.startDate, range.endDate), [range])

    const run = async () => {
        const { action, dates } = confirm
        setConfirm(null)
        setSaving(true)
        const call = action === 'close' ? closeDatesForAll : reopenDatesForAll
        let { data, error } = await call(dates)
        setSaving(false)
        if (error) { toast.error(error); return }
        if (data) {
            toast.success(action === 'close'
                ? `Closed ${describeDates(dates)} on ${data.roomsUpdated} room${data.roomsUpdated === 1 ? '' : 's'}`
                : `Reopened ${describeDates(dates)} on ${data.roomsUpdated} room${data.roomsUpdated === 1 ? '' : 's'}`)
            if (action === 'close') { setRange(EMPTY_RANGE) }
            load()
        }
    }

    return (
        <Grid container spacing={2.75}>
            <Grid item xs={12}>
                <Stack spacing={0.5}>
                    <Typography variant="h4">Closed dates</Typography>
                    <Typography variant="body2" color="textSecondary">
                        Close or reopen dates on every room of every place at once.
                    </Typography>
                </Stack>
            </Grid>

            <Grid item xs={12} md={7}>
                <Card variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={2}>
                        <Typography variant="h5">Pick dates</Typography>
                        <Typography variant="body2" color="textSecondary">
                            Click one day, or click a start day and an end day for a range.
                        </Typography>

                        <Box sx={{ overflowX: 'auto', display: 'flex', justifyContent: 'center' }}>
                            <DateRange
                                minDate={new Date()}
                                months={window.innerWidth < 900 ? 1 : 2}
                                direction="horizontal"
                                ranges={[range]}
                                onChange={(e) => { setRange(e.selection) }}
                                moveRangeOnFirstSelection={false}
                                retainEndDateOnFirstSelection={false}
                                showDateDisplay={false}
                                rangeColors={['#d32f2f']}
                                editableDateInputs={false}
                            />
                        </Box>

                        <Divider />

                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1}
                            justifyContent="space-between"
                            alignItems={{ xs: 'stretch', sm: 'center' }}
                        >
                            <Typography variant="body1" sx={{ fontWeight: 500 }}>
                                {selected.length ? describeDates(selected) : 'No dates picked'}
                            </Typography>
                            <Stack direction="row" spacing={1} justifyContent="flex-end">
                                <Button
                                    color="secondary"
                                    variant="outlined"
                                    disabled={!selected.length || saving}
                                    onClick={() => { setConfirm({ action: 'reopen', dates: selected }) }}
                                >
                                    Reopen on all places
                                </Button>
                                <Button
                                    color="error"
                                    variant="contained"
                                    disabled={!selected.length || saving}
                                    onClick={() => { setConfirm({ action: 'close', dates: selected }) }}
                                >
                                    {saving ? <CircularProgress size={22} style={{ color: 'white' }} /> : 'Close on all places'}
                                </Button>
                            </Stack>
                        </Stack>
                    </Stack>
                </Card>
            </Grid>

            <Grid item xs={12} md={5}>
                <Stack spacing={2}>
                    <Card variant="outlined">
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 2, py: 1.5 }}>
                            <Typography variant="h5">Currently closed</Typography>
                            {!loading && (
                                <Chip
                                    size="small"
                                    label={closed.length ? `${closed.length} date${closed.length > 1 ? 's' : ''}` : 'None'}
                                    sx={closed.length
                                        ? { bgcolor: 'error.lighter', color: 'error.main', fontWeight: 500 }
                                        : { bgcolor: 'secondary.lighter', color: 'text.secondary', fontWeight: 500 }}
                                />
                            )}
                        </Stack>
                        <Divider />
                        <Box sx={{ maxHeight: 420, overflowY: 'auto' }}>
                            {loading ? (
                                <Stack spacing={1} sx={{ p: 2 }}>
                                    {[0, 1, 2].map((key) => <Skeleton key={key} variant="rounded" height={36} />)}
                                </Stack>
                            ) : closed.length === 0 ? (
                                <Typography variant="body2" color="textSecondary" sx={{ p: 2 }}>
                                    No upcoming dates are closed on any room.
                                </Typography>
                            ) : closed.map((item) => {
                                const everywhere = totalRooms > 0 && item.roomCount >= totalRooms
                                return (
                                    <Stack
                                        key={item.date}
                                        direction="row"
                                        alignItems="center"
                                        spacing={1}
                                        sx={{ px: 2, py: 1, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}
                                    >
                                        <Typography variant="body2" sx={{ flex: 1 }}>
                                            {moment(item.date).format('ddd, D MMM YYYY')}
                                        </Typography>
                                        <Chip
                                            size="small"
                                            variant={everywhere ? 'filled' : 'outlined'}
                                            color={everywhere ? 'error' : 'default'}
                                            label={everywhere ? 'All rooms' : `${item.roomCount} of ${totalRooms} rooms`}
                                        />
                                        <Tooltip title="Reopen on all places">
                                            <span>
                                                <IconButton
                                                    size="small"
                                                    disabled={saving}
                                                    onClick={() => { setConfirm({ action: 'reopen', dates: [item.date] }) }}
                                                >
                                                    <UndoOutlined />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                    </Stack>
                                )
                            })}
                        </Box>
                    </Card>

                    <Alert severity="info">
                        <Stack spacing={1}>
                            <span>A closed date can&rsquo;t be booked on the site. Prices are not changed.</span>
                            <span>Existing bookings on those dates are not cancelled.</span>
                            <span>Reopening here also reopens the date on rooms that had it closed one by one.</span>
                        </Stack>
                    </Alert>
                </Stack>
            </Grid>

            <Dialog open={!!confirm} onClose={() => { setConfirm(null) }}>
                {confirm && (
                    <Grid container p={2.5} spacing={2} sx={{ maxWidth: 440 }}>
                        <Grid item xs={12}>
                            <Typography variant="h5" gutterBottom>
                                {confirm.action === 'close' ? 'Close these dates everywhere?' : 'Reopen these dates everywhere?'}
                            </Typography>
                            <Typography variant="body2" color="textSecondary" gutterBottom>
                                {describeDates(confirm.dates)}
                            </Typography>
                            <Typography variant="body2" color="textSecondary">
                                {confirm.action === 'close'
                                    ? `Guests won't be able to book these dates on any of the ${totalRooms} rooms. Existing bookings stay as they are.`
                                    : 'These dates will open on every room, including rooms where they were closed one by one.'}
                            </Typography>
                        </Grid>
                        <Grid item container xs={12} justifyContent={"flex-end"} spacing={1}>
                            <Grid item>
                                <Button color="secondary" variant="outlined" onClick={() => { setConfirm(null) }}>
                                    Cancel
                                </Button>
                            </Grid>
                            <Grid item>
                                <Button
                                    variant="contained"
                                    color={confirm.action === 'close' ? 'error' : 'primary'}
                                    onClick={run}
                                >
                                    {confirm.action === 'close' ? 'Close dates' : 'Reopen dates'}
                                </Button>
                            </Grid>
                        </Grid>
                    </Grid>
                )}
            </Dialog>
        </Grid>
    )
}

export default ClosedDates
