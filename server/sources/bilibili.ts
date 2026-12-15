interface WapRes {
  code: number
  exp_str: string
  list: {
    hot_id: number
    keyword: string
    show_name: string
    score: number
    word_type: number
    goto_type: number
    goto_value: string
    icon: string
    live_id: any[]
    call_reason: number
    heat_layer: string
    pos: number
    id: number
    status: string
    name_type: string
    resource_id: number
    set_gray: number
    card_values: any[]
    heat_score: number
    stat_datas: {
      etime: string
      stime: string
      is_commercial: string
    }
  }[]
  top_list: any[]
  hotword_egg_info: string
  seid: string
  timestamp: number
  total_count: number
}

// Interface for Bilibili Hot Video response
interface HotVideoRes {
  code: number
  message: string
  ttl: number
  data: {
    list: {
      aid: number
      videos: number
      tid: number
      tname: string
      copyright: number
      pic: string
      title: string
      pubdate: number
      ctime: number
      desc: string
      state: number
      duration: number
      owner: {
        mid: number
        name: string
        face: string
      }
      stat: {
        view: number
        danmaku: number
        reply: number
        favorite: number
        coin: number
        share: number
        now_rank: number
        his_rank: number
        like: number
        dislike: number
      }
      dynamic: string
      cid: number
      dimension: {
        width: number
        height: number
        rotate: number
      }
      short_link: string
      short_link_v2: string
      bvid: string
      rcmd_reason: {
        content: string
        corner_mark: number
      }
    }[]
  }
}

// Interface for uapis.cn hotboard fallback response
interface UapisRes {
  list?: {
    title: string
    url?: string
    hot_value?: string | number
    extra?: {
      bvid?: string
      desc?: string
      pic?: string
      pubdate?: string | number
      owner?: {
        name?: string
      }
      stat?: {
        view?: number
        like?: number
      }
    }
  }[]
}

async function fallback() {
  const url = "https://uapis.cn/api/v1/misc/hotboard?type=bilibili"
  const res: UapisRes = await myFetch(url)
  if (!res?.list?.length) {
    throw new Error("uapis bilibili hotboard returned no data")
  }
  return res.list.filter(item => item?.title).map((item) => {
    const extra = item.extra ?? {}
    const pubDate = typeof extra.pubdate === "number"
      ? extra.pubdate * (extra.pubdate < 1000000000000 ? 1000 : 1)
      : extra.pubdate
        ? Date.parse(extra.pubdate)
        : undefined
    const info = [
      extra.owner?.name,
      typeof extra.stat?.view === "number" ? `${formatNumber(extra.stat.view)}观看` : undefined,
      typeof extra.stat?.like === "number" ? `${formatNumber(extra.stat.like)}点赞` : undefined,
    ].filter(Boolean).join(" · ") || (item.hot_value !== undefined ? String(item.hot_value) : undefined)
    return {
      id: extra.bvid || item.url || item.title,
      title: item.title,
      url: item.url || (extra.bvid ? `https://www.bilibili.com/video/${extra.bvid}` : `https://search.bilibili.com/all?keyword=${encodeURIComponent(item.title)}`),
      ...(pubDate && !Number.isNaN(pubDate) ? { pubDate } : {}),
      extra: {
        ...(info ? { info } : {}),
        ...(extra.desc ? { hover: extra.desc } : {}),
        ...(extra.pic ? { icon: extra.pic } : {}),
      },
    }
  })
}

const hotSearch = defineSource(async () => {
  try {
    const url = "https://s.search.bilibili.com/main/hotword?limit=30"
    const res: WapRes = await myFetch(url)
    if (!res?.list?.length) {
      throw new Error("bilibili hotword returned no data")
    }
    return res.list.map(k => ({
      id: k.keyword,
      title: k.show_name,
      url: `https://search.bilibili.com/all?keyword=${encodeURIComponent(k.keyword)}`,
      extra: {
        icon: k.icon,
      },
    }))
  } catch {
    return fallback()
  }
})

const hotVideo = defineSource(async () => {
  try {
    const url = "https://api.bilibili.com/x/web-interface/popular"
    const res: HotVideoRes = await myFetch(url)
    if (res?.code !== 0 || !res?.data?.list?.length) {
      throw new Error("bilibili popular returned no data")
    }
    return res.data.list.map(video => ({
      id: video.bvid,
      title: video.title,
      url: `https://www.bilibili.com/video/${video.bvid}`,
      pubDate: video.pubdate * 1000,
      extra: {
        info: `${video.owner.name} · ${formatNumber(video.stat.view)}观看 · ${formatNumber(video.stat.like)}点赞`,
        hover: video.desc,
        icon: video.pic,
      },
    }))
  } catch {
    return fallback()
  }
})

const ranking = defineSource(async () => {
  try {
    const url = "https://api.bilibili.com/x/web-interface/ranking/v2"
    const res: HotVideoRes = await myFetch(url)
    if (res?.code !== 0 || !res?.data?.list?.length) {
      throw new Error("bilibili ranking returned no data")
    }
    return res.data.list.map(video => ({
      id: video.bvid,
      title: video.title,
      url: `https://www.bilibili.com/video/${video.bvid}`,
      pubDate: video.pubdate * 1000,
      extra: {
        info: `${video.owner.name} · ${formatNumber(video.stat.view)}观看 · ${formatNumber(video.stat.like)}点赞`,
        hover: video.desc,
        icon: video.pic,
      },
    }))
  } catch {
    return fallback()
  }
})

function formatNumber(num: number): string {
  if (num >= 10000) {
    return `${Math.floor(num / 10000)}w+`
  }
  return num.toString()
}

export default defineSource({
  "bilibili": hotSearch,
  "bilibili-hot-search": hotSearch,
  "bilibili-hot-video": hotVideo,
  "bilibili-ranking": ranking,
})
